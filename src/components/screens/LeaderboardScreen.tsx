import { useI18n } from '../../i18n/I18nContext';
import { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  Bot,
  CalendarDays,
  Crown,
  Globe2,
  MapPin,
  RefreshCw,
  Shield,
  Trophy,
  Upload,
  Users,
} from 'lucide-react';
import { BOT_OPPONENTS } from '../../data/modes';
import { COUNTRIES, getUiStrings } from '../../i18n';
import { fetchCloudLeaderboard, getFreshIdToken } from '../../lib/firebase';
import { CompetitionResponse, fetchCompetitions, fetchFriendsList } from '../../lib/platform';
import { AppLanguage, FriendEntry, PlayerProgress, ServerLeaderboardEntry } from '../../types/game';
import { soundEngine } from '../../utils/audio';
import { apiUrl } from '../../utils/apiBase';
import { formatFaNumber, getLevelInfo, toFa } from '../../utils/persian';
import { VerifiedBadge } from '../VerifiedBadge';
import { OwnerBadge, VipBadge } from '../VipBadge';

interface LeaderboardScreenProps {
  playerName: string;
  progress: PlayerProgress;
  countryCode?: string;
  language?: AppLanguage;
  onOpenClanRankings?: () => void;
  onBack: () => void;
}

type BoardTab = 'server' | 'country' | 'seasonal' | 'friends' | 'bots';

export function LeaderboardScreen({
  playerName,
  progress,
  countryCode = 'IR',
  language = 'fa',
  onOpenClanRankings,
  onBack,
}: LeaderboardScreenProps) {
  const { ui } = useI18n();
  const [tab, setTab] = useState<BoardTab>('server');
  const [entries, setEntries] = useState<ServerLeaderboardEntry[]>([]);
  const [competition, setCompetition] = useState<CompetitionResponse | null>(null);
  const [friends, setFriends] = useState<FriendEntry[]>([]);
  const [selectedCountry, setSelectedCountry] = useState(countryCode || 'IR');
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string>('');

  const fetchBoard = useCallback(async () => {
    setLoading(true);
    try {
      const [cloudRows, serverRes, compData, friendRows] = await Promise.all([
        fetchCloudLeaderboard(50).catch(() => [] as ServerLeaderboardEntry[]),
        fetch(apiUrl('/api/leaderboard'))
          .then((r) => (r.ok ? r.json() : { entries: [] }))
          .catch(() => ({ entries: [] })),
        fetchCompetitions(tab === 'country' ? selectedCountry : 'ALL').catch(() => null),
        fetchFriendsList().catch(() => [] as FriendEntry[]),
      ]);
      const serverRows: ServerLeaderboardEntry[] = Array.isArray(serverRes.entries)
        ? serverRes.entries
        : [];

      const map = new Map<string, ServerLeaderboardEntry>();
      for (const row of [...serverRows, ...cloudRows]) {
        const prev = map.get(row.playerId);
        if (!prev) {
          map.set(row.playerId, row);
        } else {
          map.set(row.playerId, {
            ...prev,
            ...row,
            score: Math.max(prev.score, row.score),
            level: Math.max(prev.level, row.level),
            bestStreak: Math.max(prev.bestStreak, row.bestStreak),
            totalGames: Math.max(prev.totalGames, row.totalGames),
            isVerifiedOwner: Boolean(prev.isVerifiedOwner || row.isVerifiedOwner),
            isVip: Boolean(prev.isVip || row.isVip),
          });
        }
      }
      const merged = Array.from(map.values())
        .sort((a, b) => b.score - a.score || b.level - a.level)
        .slice(0, 50);
      setEntries(merged);
      setCompetition(compData);
      setFriends(friendRows.filter((f) => f.status === 'accepted'));
      setStatusMsg('');
    } catch {
      setStatusMsg('در حال حاضر دریافت جدول سرور ممکن نبود.');
    } finally {
      setLoading(false);
    }
  }, [tab, selectedCountry]);

  useEffect(() => {
    void fetchBoard();
  }, [fetchBoard]);

  const handleSubmitScore = async () => {
    if (progress.highScore <= 0) {
      setStatusMsg('ابتدا یک مسابقه انجام بده تا رکوردت ثبت شود.');
      return;
    }
    setLoading(true);
    soundEngine.playClick();
    try {
      const accuracy =
        progress.totalAnswered > 0
          ? Math.round((progress.totalCorrect / progress.totalAnswered) * 100)
          : 0;
      const token = await getFreshIdToken();
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch(apiUrl('/api/leaderboard'), {
        method: 'POST',
        headers,
        body: JSON.stringify({
          playerId: progress.playerId,
          playerName,
          score: progress.highScore,
          level: getLevelInfo(progress.xp).level,
          accuracy,
          bestStreak: progress.bestStreak,
          totalGames: progress.totalGames,
          skinId: progress.equipped.skin,
          frameId: progress.equipped.frame,
          countryCode: selectedCountry,
        }),
      });
      if (!res.ok) throw new Error('failed');
      const data = await res.json();
      setEntries(Array.isArray(data.entries) ? data.entries : []);
      soundEngine.playCoin();
      setStatusMsg(`رکورد تو با رتبه ${toFa(data.rank)} در سرور ثبت شد!`);
    } catch {
      setStatusMsg('خطا در ارسال رکورد به سرور.');
    } finally {
      setLoading(false);
    }
  };

  const countryInfo = (code?: string) =>
    COUNTRIES.find((c) => c.code === code) || { flag: '🌍', nameFa: code || 'جهانی' };

  return (
    <div className="animate-screen-enter flex min-h-dvh w-full flex-col px-4 py-4 sm:px-6 max-w-2xl mx-auto pb-24">
      <header className="flex items-center justify-between gap-3 mb-3">
        <button
          type="button"
          onClick={onBack}
          aria-label={ui.back}
          className="btn-3d btn-3d-purple flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl"
        >
          <ArrowRight className="h-6 w-6" />
        </button>

        <h2 className="text-2xl sm:text-3xl font-black text-amber-300 drop-shadow-[0_3px_0_rgba(59,7,100,0.9)]">
          رتبه‌بندی بازیکنان
        </h2>

        <button
          type="button"
          onClick={() => void fetchBoard()}
          aria-label={ui.refresh}
          className="btn-3d btn-3d-cyan flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl"
        >
          <RefreshCw className={`h-5 w-5 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </header>

      {/* Active Weekly Event Banner */}
      {competition?.event && (
        <div className="mb-3 rounded-3xl border-2 border-amber-300/60 bg-gradient-to-l from-amber-950/75 via-purple-950/80 to-indigo-950/85 p-3.5 shadow-[0_0_24px_rgba(251,191,36,0.18)]">
          <div className="flex items-center justify-between gap-2 mb-1">
            <span className="inline-flex items-center gap-1.5 text-xs font-black text-amber-300">
              <CalendarDays className="h-4 w-4" />
              رویداد هفتگی · فصل {competition.seasonKey}
            </span>
            <span className="rounded-full bg-amber-400/20 border border-amber-300/60 px-2 py-0.5 text-[10px] font-black text-amber-200 tabular-nums">
              ×{toFa(competition.event.bonusMultiplier)} امتیاز
            </span>
          </div>
          <div className="text-sm font-black text-white">
            {language === 'fa' ? competition.event.titleFa : competition.event.titleEn}
          </div>
          <p className="text-[11px] text-violet-100/90 mt-0.5">
            {language === 'fa' ? competition.event.descriptionFa : competition.event.descriptionEn}
          </p>
        </div>
      )}

      {/* Shortcut to Global Clan Rankings */}
      {onOpenClanRankings && (
        <button
          type="button"
          onClick={onOpenClanRankings}
          className="btn-3d btn-3d-blue mb-3 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl text-xs sm:text-sm font-black"
        >
          <Shield className="h-4 w-4 text-amber-300" />
          <span>جدول جهانی اتحادها (Clans)</span>
        </button>
      )}

      {/* Multi-mode Leaderboard Tabs */}
      <div className="grid grid-cols-5 gap-1 p-1 rounded-2xl bg-indigo-950/75 border border-violet-300/30 mb-3">
        {(
          [
            { id: 'server', label: ui.globalLabel, icon: Globe2 },
            { id: 'country', label: ui.countryTabLabel, icon: MapPin },
            { id: 'seasonal', label: ui.seasonalTabLabel, icon: Trophy },
            { id: 'friends', label: ui.friendsTabLabel, icon: Users },
            { id: 'bots', label: 'ربات', icon: Bot },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`min-h-[42px] rounded-xl text-[10px] sm:text-xs font-extrabold flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 ${
                active ? 'bg-cyan-400 text-indigo-950' : 'text-indigo-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span className="truncate">{t.label}</span>
            </button>
          );
        })}
      </div>

      {tab === 'server' && (
        <>
          <div className="glass-stage rounded-3xl p-4 mb-4 flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-cyan-200">بالاترین رکورد فعلی تو</div>
              <div className="text-2xl font-black text-amber-300 tabular-nums">
                {formatFaNumber(progress.highScore)} امتیاز
              </div>
            </div>
            <button
              type="button"
              disabled={loading}
              onClick={handleSubmitScore}
              className="btn-3d btn-3d-gold flex min-h-[46px] items-center gap-2 rounded-2xl px-4 text-sm font-black shrink-0"
            >
              <Upload className="h-4 w-4" />
              <span>ثبت در جدول</span>
            </button>
          </div>

          {statusMsg && (
            <div className="mb-3 rounded-2xl bg-indigo-950/85 border border-cyan-300/45 p-2.5 text-center text-xs font-bold text-cyan-100">
              {statusMsg}
            </div>
          )}

          {entries.length === 0 ? (
            <div className="glass-stage rounded-3xl p-8 text-center">
              <Trophy className="h-12 w-12 text-amber-300/70 mx-auto mb-3" />
              <h3 className="text-lg font-black text-white mb-1">هنوز رکوردی ثبت نشده</h3>
              <p className="text-xs text-indigo-200/90 leading-relaxed">
                این جدول فقط رکوردهای واقعی ثبت‌شده توسط بازیکنان را نمایش می‌دهد و هیچ بازیکن ساختگی در آن وجود ندارد. اولین نفر باش!
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {entries.map((entry, idx) => {
                const isMe = entry.playerId === progress.playerId;
                return (
                  <div
                    key={entry.playerId}
                    className={`flex items-center justify-between gap-3 rounded-2xl border-2 p-3.5 ${
                      isMe
                        ? 'bg-cyan-950/80 border-cyan-300'
                        : entry.isVerifiedOwner || entry.isVip
                          ? 'bg-gradient-to-l from-[#2b1548]/90 via-indigo-950/90 to-[#1c1326]/90 border-amber-300/60 shadow-[0_0_16px_rgba(251,191,36,0.16)]'
                          : 'bg-indigo-950/75 border-violet-300/30'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl font-black text-base tabular-nums ${
                          idx === 0
                            ? 'bg-yellow-300 text-indigo-950'
                            : idx === 1
                              ? 'bg-slate-200 text-indigo-950'
                              : idx === 2
                                ? 'bg-amber-600 text-white'
                                : 'bg-indigo-900 text-cyan-200'
                        }`}
                      >
                        {idx === 0 ? <Crown className="h-5 w-5" /> : toFa(idx + 1)}
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-black text-white flex items-center gap-1 flex-wrap min-w-0">
                          <span className="truncate">{entry.playerName}</span>
                          {entry.countryCode && (
                            <span className="text-xs">{countryInfo(entry.countryCode).flag}</span>
                          )}
                          {entry.isVerifiedOwner && (
                            <>
                              <VerifiedBadge size="xs" />
                              <OwnerBadge size="xs" />
                            </>
                          )}
                          {!entry.isVerifiedOwner && entry.isVip && <VipBadge size="xs" />}
                          {isMe && <span className="text-cyan-200 shrink-0">(تو)</span>}
                        </div>
                        <div className="text-xs text-indigo-200/85 tabular-nums">
                          سطح {toFa(entry.level)} · دقت {toFa(entry.accuracy)}٪
                        </div>
                      </div>
                    </div>
                    <div className="text-lg font-black text-amber-300 tabular-nums shrink-0">
                      {formatFaNumber(entry.score)}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {(tab === 'country' || tab === 'seasonal') && (
        <div className="space-y-3">
          {tab === 'country' && (
            <div className="glass-stage rounded-2xl p-3 flex items-center gap-2">
              <MapPin className="h-4 w-4 text-cyan-300 shrink-0" />
              <span className="text-xs font-black text-white shrink-0">انتخاب کشور:</span>
              <select
                value={selectedCountry}
                onChange={(e) => setSelectedCountry(e.target.value)}
                className="flex-1 rounded-xl border border-violet-300/35 bg-indigo-950/85 px-3 py-1.5 text-xs font-bold text-white"
              >
                {COUNTRIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.flag} {c.nameFa}
                  </option>
                ))}
              </select>
            </div>
          )}

          {competition?.seasonPrizes && competition.seasonPrizes.length > 0 && (
            <div className="grid grid-cols-3 gap-2">
              {competition.seasonPrizes.map((prize) => (
                <div
                  key={prize.rank}
                  className="rounded-2xl border border-amber-300/35 bg-indigo-950/75 p-2.5 text-center"
                >
                  <div className="text-[10px] font-black text-amber-200">رتبه {toFa(prize.rank)}</div>
                  <div className="text-xs font-black text-white mt-0.5">{prize.titleFa}</div>
                  <div className="text-[11px] font-black text-yellow-300 tabular-nums mt-0.5">
                    {formatFaNumber(prize.coins)} سکه
                  </div>
                </div>
              ))}
            </div>
          )}

          {!competition || competition.seasonRankings.length === 0 ? (
            <div className="glass-stage rounded-3xl p-6 text-center text-xs text-violet-200/85">
              هنوز امتیاز تأییدشده‌ای در این فصل برای فیلتر انتخابی ثبت نشده است. با بازی کردن امتیاز فصلی می‌گیری!
            </div>
          ) : (
            <div className="space-y-2">
              {competition.seasonRankings.map((row) => (
                <div
                  key={row.userId}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-violet-300/30 bg-indigo-950/75 p-3"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-900 font-black text-sm text-cyan-200 tabular-nums">
                      {toFa(row.rank)}
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-black text-white truncate">
                        {countryInfo(row.countryCode).flag} {row.playerName}
                      </div>
                      <div className="text-[11px] text-indigo-200/80 tabular-nums">
                        {toFa(row.matches)} مسابقه تأییدشده
                      </div>
                    </div>
                  </div>
                  <div className="text-base font-black text-amber-300 tabular-nums">
                    {formatFaNumber(row.score)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'friends' && (
        <div className="space-y-2.5">
          {friends.length === 0 ? (
            <div className="glass-stage rounded-3xl p-6 text-center text-xs text-violet-200/85">
              هنوز دوستی در لیست تو نیست. از بخش «دوستان» دوستانت را اضافه کن تا امتیازشان را اینجا مقایسه کنی.
            </div>
          ) : (
            friends
              .sort((a, b) => (b.score || 0) - (a.score || 0))
              .map((f, idx) => (
                <div
                  key={f.userId}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-cyan-300/30 bg-indigo-950/75 p-3.5"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-cyan-900/80 font-black text-cyan-200 tabular-nums">
                      {toFa(idx + 1)}
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-black text-white truncate">{f.playerName}</div>
                      <div className="text-[11px] text-indigo-200/80 tabular-nums">
                        سطح {toFa(f.level || 1)}
                      </div>
                    </div>
                  </div>
                  <div className="text-base font-black text-amber-300 tabular-nums">
                    {formatFaNumber(f.score || 0)}
                  </div>
                </div>
              ))
          )}
        </div>
      )}

      {tab === 'bots' && (
        <div className="space-y-3">
          <div className="rounded-2xl bg-indigo-950/70 border border-cyan-300/30 p-3 text-xs text-cyan-100 leading-relaxed">
            موارد زیر فقط <strong>ربات‌های تمرینی هوش مصنوعی</strong> هستند و به‌عنوان بازیکن واقعی معرفی نمی‌شوند.
          </div>
          {BOT_OPPONENTS.map((bot, idx) => (
            <div
              key={bot.id}
              className="glass-stage rounded-2xl p-4 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3">
                <span className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br ${bot.gradient} text-white`}>
                  <Bot className="h-6 w-6" />
                </span>
                <div>
                  <div className="text-base font-black text-white">{bot.name}</div>
                  <div className="text-xs text-indigo-200">{bot.title} · دقت تقریبی {toFa(Math.round(bot.accuracy * 100))}٪</div>
                </div>
              </div>
              <div className="text-left tabular-nums">
                <div className="text-sm font-black text-amber-300">
                  معیار: {formatFaNumber((idx + 1) * 450)}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
