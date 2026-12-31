import {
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
} from '../types/game';
import { apiUrl } from '../utils/apiBase';
import { getFreshIdToken } from './firebase';

async function authHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const token = await getFreshIdToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

async function parseJsonOrThrow<T>(res: Response): Promise<T> {
  let body: Record<string, unknown> = {};
  try {
    body = (await res.json()) as Record<string, unknown>;
  } catch {
    body = {};
  }
  if (!res.ok) {
    throw new Error(typeof body.error === 'string' && body.error ? body.error : 'عملیات انجام نشد.');
  }
  return body as T;
}

export async function fetchApprovedCommunityQuestions(): Promise<Question[]> {
  try {
    const res = await fetch(apiUrl('/api/questions/approved'));
    if (!res.ok) return [];
    const data = (await res.json()) as { questions?: Question[] };
    return Array.isArray(data.questions) ? data.questions : [];
  } catch {
    return [];
  }
}

export async function submitCommunityQuestion(payload: {
  category: CategoryId;
  difficulty: Difficulty;
  language: AppLanguage;
  question: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
  hint?: string;
  authorName: string;
}): Promise<UserQuestionSubmission> {
  const res = await fetch(apiUrl('/api/questions/submit'), {
    method: 'POST',
    headers: await authHeaders(),
    body: JSON.stringify(payload),
  });
  const data = await parseJsonOrThrow<{ submission: UserQuestionSubmission }>(res);
  return data.submission;
}

export async function reportQuestionIssue(payload: {
  questionId: string;
  questionText: string;
  reason: string;
  reporterName: string;
}): Promise<void> {
  const res = await fetch(apiUrl('/api/questions/report'), {
    method: 'POST',
    headers: await authHeaders(),
    body: JSON.stringify(payload),
  });
  await parseJsonOrThrow<{ ok: boolean }>(res);
}

export async function validateMatchOnServer(payload: {
  matchId: string;
  score: number;
  correctCount: number;
  totalQuestions: number;
  countryCode?: string;
  playerName?: string;
}): Promise<{ ok: boolean; accepted?: boolean; verifiedScore?: number; seasonScore?: number }> {
  try {
    const token = await getFreshIdToken();
    if (!token) return { ok: false };
    const res = await fetch(apiUrl('/api/matches/validate'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return { ok: false };
    return (await res.json()) as {
      ok: boolean;
      accepted?: boolean;
      verifiedScore?: number;
      seasonScore?: number;
    };
  } catch {
    return { ok: false };
  }
}

export interface CompetitionResponse {
  event: ActiveEventInfo;
  seasonKey: string;
  seasonRankings: {
    userId: string;
    playerName: string;
    countryCode: string;
    score: number;
    matches: number;
    rank: number;
  }[];
  seasonPrizes: { rank: number; titleFa: string; coins: number; badge: string }[];
}

export async function fetchCompetitions(country?: string): Promise<CompetitionResponse | null> {
  try {
    const qs = country && country !== 'ALL' ? `?country=${encodeURIComponent(country)}` : '';
    const res = await fetch(apiUrl(`/api/competitions${qs}`));
    if (!res.ok) return null;
    return (await res.json()) as CompetitionResponse;
  } catch {
    return null;
  }
}

export async function fetchFriendsList(): Promise<FriendEntry[]> {
  const token = await getFreshIdToken();
  if (!token) return [];
  const res = await fetch(apiUrl('/api/friends'), {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) return [];
  const data = (await res.json()) as { friends?: FriendEntry[] };
  return Array.isArray(data.friends) ? data.friends : [];
}

export async function sendFriendRequest(
  targetUid: string,
  playerName: string,
  targetName = 'بازیکن',
): Promise<void> {
  const res = await fetch(apiUrl('/api/friends/request'), {
    method: 'POST',
    headers: await authHeaders(),
    body: JSON.stringify({ targetUid, playerName, targetName }),
  });
  await parseJsonOrThrow<{ ok: boolean }>(res);
}

export async function respondFriendRequest(
  targetUid: string,
  accept: boolean,
  playerName: string,
): Promise<void> {
  const res = await fetch(apiUrl(`/api/friends/${encodeURIComponent(targetUid)}/respond`), {
    method: 'POST',
    headers: await authHeaders(),
    body: JSON.stringify({ accept, playerName }),
  });
  await parseJsonOrThrow<{ ok: boolean }>(res);
}

export async function removeFriend(targetUid: string): Promise<void> {
  const res = await fetch(apiUrl(`/api/friends/${encodeURIComponent(targetUid)}`), {
    method: 'DELETE',
    headers: await authHeaders(),
  });
  await parseJsonOrThrow<{ ok: boolean }>(res);
}

export async function fetchNotifications(): Promise<{
  notifications: AppNotification[];
  unreadCount: number;
}> {
  const token = await getFreshIdToken();
  if (!token) return { notifications: [], unreadCount: 0 };
  const res = await fetch(apiUrl('/api/notifications'), {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) return { notifications: [], unreadCount: 0 };
  const data = (await res.json()) as { notifications?: AppNotification[]; unreadCount?: number };
  return {
    notifications: Array.isArray(data.notifications) ? data.notifications : [],
    unreadCount: Number(data.unreadCount) || 0,
  };
}

export async function markNotificationRead(id: string | 'all'): Promise<void> {
  const res = await fetch(apiUrl(`/api/notifications/${encodeURIComponent(id)}/read`), {
    method: 'POST',
    headers: await authHeaders(),
  });
  if (!res.ok) return;
}

export async function sendMatchInviteNotification(
  targetUid: string,
  roomCode: string,
  playerName: string,
): Promise<void> {
  const res = await fetch(apiUrl('/api/notifications/match-invite'), {
    method: 'POST',
    headers: await authHeaders(),
    body: JSON.stringify({ targetUid, roomCode, playerName }),
  });
  await parseJsonOrThrow<{ ok: boolean }>(res);
}

// Owner moderation helpers
export async function fetchOwnerQuestionSubmissions(): Promise<UserQuestionSubmission[]> {
  const res = await fetch(apiUrl('/api/owner/questions/submissions'), {
    headers: await authHeaders(),
  });
  const data = await parseJsonOrThrow<{ submissions: UserQuestionSubmission[] }>(res);
  return Array.isArray(data.submissions) ? data.submissions : [];
}

export async function reviewOwnerQuestionSubmission(
  id: string,
  decision: 'approve' | 'reject',
  note = '',
): Promise<void> {
  const res = await fetch(
    apiUrl(`/api/owner/questions/submissions/${encodeURIComponent(id)}/review`),
    {
      method: 'POST',
      headers: await authHeaders(),
      body: JSON.stringify({ decision, note }),
    },
  );
  await parseJsonOrThrow<{ ok: boolean }>(res);
}

export async function fetchOwnerQuestionReports(): Promise<QuestionReportItem[]> {
  const res = await fetch(apiUrl('/api/owner/questions/reports'), {
    headers: await authHeaders(),
  });
  const data = await parseJsonOrThrow<{ reports: QuestionReportItem[] }>(res);
  return Array.isArray(data.reports) ? data.reports : [];
}

export async function resolveOwnerQuestionReport(
  id: string,
  action: 'resolve' | 'dismiss',
  note = '',
): Promise<void> {
  const res = await fetch(
    apiUrl(`/api/owner/questions/reports/${encodeURIComponent(id)}/resolve`),
    {
      method: 'POST',
      headers: await authHeaders(),
      body: JSON.stringify({ action, note }),
    },
  );
  await parseJsonOrThrow<{ ok: boolean }>(res);
}

export async function fetchOwnerBans(): Promise<BannedAccountRecord[]> {
  const res = await fetch(apiUrl('/api/owner/bans'), {
    headers: await authHeaders(),
  });
  const data = await parseJsonOrThrow<{ bans: BannedAccountRecord[] }>(res);
  return Array.isArray(data.bans) ? data.bans : [];
}

export async function banUserAsOwner(
  userId: string,
  playerName: string,
  reason: string,
): Promise<void> {
  const res = await fetch(apiUrl('/api/owner/bans'), {
    method: 'POST',
    headers: await authHeaders(),
    body: JSON.stringify({ userId, playerName, reason }),
  });
  await parseJsonOrThrow<{ ok: boolean }>(res);
}

export async function unbanUserAsOwner(userId: string): Promise<void> {
  const res = await fetch(apiUrl(`/api/owner/bans/${encodeURIComponent(userId)}`), {
    method: 'DELETE',
    headers: await authHeaders(),
  });
  await parseJsonOrThrow<{ ok: boolean }>(res);
}
