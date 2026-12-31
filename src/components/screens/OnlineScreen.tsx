import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Copy,
  Crown,
  LogIn,
  Play,
  Plus,
  Search,
  Swords,
  Users,
  Wifi,
  WifiOff,
  XCircle,
} from 'lucide-react';
import { wsUrl } from '../../utils/apiBase';
import {
  Difficulty,
  EquippedCosmetics,
  OnlineRoomSnapshot,
  QuizzyMood,
} from '../../types/game';
import { soundEngine } from '../../utils/audio';
import { OPTION_LETTERS, formatFaNumber, toFa } from '../../utils/persian';
import { QuizzyMascot } from '../QuizzyMascot';
import { useI18n } from '../../i18n/I18nContext';

interface GroupRoomSnapshot {
  code: string;
  hostId: string;
  status: 'waiting' | 'playing' | 'finished';
  difficulty: Difficulty;
  totalQuestions: number;
  currentIndex: number;
  questionStartedAt: number;
  questionDurationMs: number;
  reveal: boolean;
  question: {
    id: string;
    question: string;
    options: [string, string, string, string];
    correctIndex: 0 | 1 | 2 | 3 | null;
    explanation: string | null;
  } | null;
  players: {
    id: string;
    name: string;
    score: number;
    correctCount: number;
    connected: boolean;
    hasAnsweredCurrent: boolean;
  }[];
}

interface OnlineScreenProps {
  playerId: string;
  playerName: string;
  equipped: EquippedCosmetics;
  initialRoomCode?: string;
  onFinishOnline: (result: {
    score: number;
    opponentName: string;
    opponentScore: number;
    correctCount: number;
    totalQuestions: number;
    difficulty: Difficulty;
    won: boolean;
  }) => void;
  onBack: () => void;
}

export function OnlineScreen({
  playerId,
  playerName,
  equipped,
  initialRoomCode = '',
  onFinishOnline,
  onBack,
}: OnlineScreenProps) {
  const { ui } = useI18n();
  const wsRef = useRef<WebSocket | null>(null);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string>('');
  const [joinCode, setJoinCode] = useState(initialRoomCode);
  const [groupJoinCode, setGroupJoinCode] = useState('');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [room, setRoom] = useState<OnlineRoomSnapshot | null>(null);
  const [groupRoom, setGroupRoom] = useState<GroupRoomSnapshot | null>(null);
  const [lobbyMode, setLobbyMode] = useState<'duel' | 'group'>('duel');
  const [queued, setQueued] = useState(false);
  const [copied, setCopied] = useState(false);
  const [timeLeft, setTimeLeft] = useState(16);
  const finishedHandledRef = useRef(false);

  useEffect(() => {
    if (initialRoomCode) setJoinCode(initialRoomCode);
  }, [initialRoomCode]);

  const connect = useCallback(() => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) return wsRef.current;

    const ws = new WebSocket(wsUrl('/ws'));
    wsRef.current = ws;

    ws.onopen = () => {
      setConnected(true);
      setError('');
    };

    ws.onclose = () => {
      setConnected(false);
      setQueued(false);
    };

    ws.onerror = () => {
      setConnected(false);
      setQueued(false);
      setError('اتصال به سرور مسابقه آنلاین برقرار نشد. لطفاً دوباره تلاش کن.');
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(String(event.data));
        if (data.type === 'room:error' || data.type === 'group:error') {
          setError(data.message || 'خطایی رخ داد.');
          soundEngine.playWrong();
          return;
        }
        if (data.type === 'match:queued') {
          setQueued(true);
          setError('');
          return;
        }
        if (data.type === 'match:cancelled') {
          setQueued(false);
          return;
        }
        if (data.type?.startsWith('group:') && data.room) {
          setError('');
          setGroupRoom(data.room as GroupRoomSnapshot);
          if (data.type === 'group:started') soundEngine.playVictory();
          return;
        }
        if (data.room) {
          setError('');
          setQueued(false);
          setRoom(data.room as OnlineRoomSnapshot);
          if (data.type === 'room:started') {
            soundEngine.playVictory();
          }
          if (data.type === 'room:finished' && !finishedHandledRef.current) {
            finishedHandledRef.current = true;
            const r = data.room as OnlineRoomSnapshot;
            const me = r.players.find((p) => p.id === playerId);
            const opp = r.players.find((p) => p.id !== playerId);
            const myScore = me?.score ?? 0;
            const oppScore = opp?.score ?? 0;
            onFinishOnline({
              score: myScore,
              opponentName: opp?.name ?? 'حریف',
              opponentScore: oppScore,
              correctCount: me?.correctCount ?? 0,
              totalQuestions: r.totalQuestions,
              difficulty: r.difficulty,
              won: myScore > oppScore,
            });
          }
        }
      } catch {
        // Ignore malformed messages
      }
    };

    return ws;
  }, [playerId, onFinishOnline]);

  useEffect(() => {
    connect();
    return () => {
      if (wsRef.current) {
        try {
          wsRef.current.send(JSON.stringify({ type: 'match:cancel' }));
          wsRef.current.send(JSON.stringify({ type: 'room:leave' }));
        } catch {
          // ignore
        }
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [connect]);

  useEffect(() => {
    const active = room && room.status === 'playing' && !room.reveal ? room : groupRoom && groupRoom.status === 'playing' && !groupRoom.reveal ? groupRoom : null;
    if (!active) return;
    const timer = window.setInterval(() => {
      const elapsed = Date.now() - active.questionStartedAt;
      const remain = Math.max(0, Math.ceil((active.questionDurationMs - elapsed) / 1000));
      setTimeLeft(remain);
    }, 200);
    return () => window.clearInterval(timer);
  }, [room, groupRoom]);

  const sendAction = (payload: Record<string, unknown>) => {
    const ws = connect();
    const doSend = () => ws.send(JSON.stringify(payload));
    if (ws.readyState === WebSocket.OPEN) {
      doSend();
    } else {
      ws.addEventListener('open', doSend, { once: true });
    }
  };

  const handleQueueToggle = () => {
    soundEngine.playClick();
    finishedHandledRef.current = false;
    if (queued) {
      sendAction({ type: 'match:cancel' });
      setQueued(false);
    } else {
      sendAction({
        type: 'match:queue',
        playerId,
        playerName,
        skinId: equipped.skin,
        outfitId: equipped.outfit,
        difficulty,
      });
    }
  };

  const handleCreate = () => {
    soundEngine.playClick();
    finishedHandledRef.current = false;
    sendAction({
      type: 'room:create',
      playerId,
      playerName,
      skinId: equipped.skin,
      outfitId: equipped.outfit,
      difficulty,
    });
  };

  const handleJoin = () => {
    const trimmed = joinCode.trim();
    if (!trimmed) {
      setError('کد اتاق را وارد کن.');
      return;
    }
    soundEngine.playClick();
    finishedHandledRef.current = false;
    sendAction({
      type: 'room:join',
      code: trimmed,
      playerId,
      playerName,
      skinId: equipped.skin,
      outfitId: equipped.outfit,
    });
  };

  const handleCreateGroup = () => {
    soundEngine.playClick();
    sendAction({ type: 'group:create', playerId, playerName, difficulty });
  };

  const handleJoinGroup = () => {
    const code = groupJoinCode.trim().toUpperCase();
    if (!code) {
      setError('کد اتاق گروهی را وارد کن (مثال: G4821)');
      return;
    }
    soundEngine.playClick();
    sendAction({ type: 'group:join', code, playerId, playerName });
  };

  const handleStartGroup = () => {
    if (!groupRoom) return;
    soundEngine.playClick();
    sendAction({ type: 'group:start', code: groupRoom.code, playerId });
  };

  const handleGroupAnswer = (optIdx: number) => {
    if (!groupRoom || groupRoom.status !== 'playing' || groupRoom.reveal) return;
    const me = groupRoom.players.find((p) => p.id === playerId);
    if (me?.hasAnsweredCurrent) return;
    soundEngine.playClick();
    sendAction({
      type: 'group:answer',
      code: groupRoom.code,
      playerId,
      questionIndex: groupRoom.currentIndex,
      optionIndex: optIdx,
    });
  };

  const handleAnswer = (optIdx: number) => {
    if (!room || room.status !== 'playing' || room.reveal) return;
    const me = room.players.find((p) => p.id === playerId);
    if (me?.hasAnsweredCurrent) return;
    soundEngine.playClick();
    sendAction({
      type: 'room:answer',
      questionIndex: room.currentIndex,
      optionIndex: optIdx,
    });
  };

  const handleCopyCode = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopied(true);
    soundEngine.playCoin();
    window.setTimeout(() => setCopied(false), 1800);
  };

  // --- Group Tournament View ---
  if (groupRoom) {
    const isHost = groupRoom.hostId === playerId;
    const me = groupRoom.players.find((p) => p.id === playerId);

    if (groupRoom.status === 'waiting') {
      return (
        <div className="animate-screen-enter mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 py-6 text-center">
          <h2 className="text-2xl font-black text-amber-300 mb-2">مسابقه گروهی (تا ۸ نفر)</h2>
          <div className="glass-stage rounded-3xl p-5 mb-4">
            <div className="text-xs font-bold text-cyan-200 mb-1">کد اتاق گروهی</div>
            <div className="text-4xl font-black tracking-[0.2em] text-amber-300 mb-3">
              {groupRoom.code}
            </div>
            <button
              type="button"
              onClick={() => handleCopyCode(groupRoom.code)}
              className="btn-3d btn-3d-cyan mb-4 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl text-sm font-black"
            >
              <Copy className="h-4 w-4" />
              <span>{copied ? 'کپی شد!' : 'کپی کد اتاق گروهی'}</span>
            </button>

            <div className="text-xs font-black text-white mb-2 text-right">
              بازیکنان حاضر ({toFa(groupRoom.players.length)} / ۸)
            </div>
            <div className="space-y-1.5 mb-4">
              {groupRoom.players.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-xl bg-indigo-950/75 px-3 py-2 text-xs font-bold text-white"
                >
                  <span className="flex items-center gap-1.5">
                    {p.id === groupRoom.hostId && <Crown className="h-3.5 w-3.5 text-amber-300" />}
                    {p.name}
                  </span>
                  <span className={p.connected ? 'text-emerald-300' : 'text-rose-300'}>
                    {p.connected ? 'آنلاین' : 'آفلاین'}
                  </span>
                </div>
              ))}
            </div>

            {isHost ? (
              <button
                type="button"
                onClick={handleStartGroup}
                className="btn-3d btn-3d-gold flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl text-base font-black"
              >
                <Play className="h-5 w-5" />
                <span>شروع مسابقه گروهی</span>
              </button>
            ) : (
              <div className="text-xs font-bold text-violet-200">منتظر شروع مسابقه توسط میزبان...</div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setGroupRoom(null)}
            className="btn-3d btn-3d-purple min-h-[44px] rounded-2xl px-6 text-sm font-black"
          >
            خروج از لابی
          </button>
        </div>
      );
    }

    if (groupRoom.status === 'finished') {
      return (
        <div className="animate-screen-enter mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 py-6">
          <h2 className="text-center text-2xl font-black text-amber-300 mb-4">نتیجه نهایی مسابقه گروهی</h2>
          <div className="glass-stage rounded-3xl p-4 space-y-2 mb-4">
            {groupRoom.players.map((p, idx) => (
              <div
                key={p.id}
                className={`flex items-center justify-between rounded-2xl border p-3 ${
                  idx === 0
                    ? 'border-amber-300 bg-amber-950/60'
                    : p.id === playerId
                      ? 'border-cyan-300 bg-cyan-950/60'
                      : 'border-white/15 bg-indigo-950/70'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-900 font-black text-sm text-amber-300 tabular-nums">
                    {toFa(idx + 1)}
                  </span>
                  <div className="text-sm font-black text-white">
                    {p.name}
                    <div className="text-[11px] font-bold text-violet-200 tabular-nums">
                      {toFa(p.correctCount)} پاسخ درست
                    </div>
                  </div>
                </div>
                <div className="text-lg font-black text-amber-300 tabular-nums">
                  {formatFaNumber(p.score)}
                </div>
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setGroupRoom(null)}
            className="btn-3d btn-3d-gold min-h-[50px] w-full rounded-2xl text-base font-black"
          >
            بازگشت به لابی آنلاین
          </button>
        </div>
      );
    }

    return (
      <div className="animate-screen-enter mx-auto flex min-h-dvh w-full max-w-xl flex-col px-3.5 py-3.5">
        <div className="mb-3 flex items-center justify-between rounded-2xl bg-indigo-950/80 border border-cyan-300/35 px-3 py-2 text-xs font-black">
          <span className="text-cyan-200 tabular-nums">
            سؤال {toFa(groupRoom.currentIndex + 1)} / {toFa(groupRoom.totalQuestions)}
          </span>
          <span className={`text-lg tabular-nums ${timeLeft <= 5 ? 'text-rose-400' : 'text-amber-300'}`}>
            {groupRoom.reveal ? '—' : toFa(timeLeft)}
          </span>
          <span className="text-emerald-300 tabular-nums">
            امتیاز من: {formatFaNumber(me?.score ?? 0)}
          </span>
        </div>

        {/* Mini live standings */}
        <div className="mb-2 flex gap-1.5 overflow-x-auto pb-1">
          {groupRoom.players.map((p, idx) => (
            <div
              key={p.id}
              className="shrink-0 rounded-xl border border-white/15 bg-indigo-950/75 px-2.5 py-1 text-[10px] font-black text-white tabular-nums"
            >
              {toFa(idx + 1)}. {p.name}: <span className="text-amber-300">{formatFaNumber(p.score)}</span>
            </div>
          ))}
        </div>

        {groupRoom.question && (
          <>
            <section className="glass-stage rounded-3xl p-4 mb-3 text-center">
              <h2 className="text-base sm:text-xl font-extrabold text-white leading-relaxed">
                {groupRoom.question.question}
              </h2>
            </section>
            <div className="grid grid-cols-1 gap-2.5">
              {groupRoom.question.options.map((opt, idx) => {
                const isRight = groupRoom.reveal && groupRoom.question?.correctIndex === idx;
                const cls = groupRoom.reveal
                  ? isRight
                    ? 'btn-3d-green'
                    : 'btn-3d-option opacity-45'
                  : 'btn-3d-option';
                return (
                  <button
                    key={`${groupRoom.question?.id}-${idx}`}
                    type="button"
                    disabled={groupRoom.reveal || Boolean(me?.hasAnsweredCurrent)}
                    onClick={() => handleGroupAnswer(idx)}
                    className={`btn-3d ${cls} flex min-h-[52px] items-center justify-between gap-3 rounded-2xl px-4 py-2.5 text-right`}
                  >
                    <span className="flex items-center gap-3">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/20 text-sm font-black">
                        {OPTION_LETTERS[idx]}
                      </span>
                      <span className="font-bold text-sm">{opt}</span>
                    </span>
                    {groupRoom.reveal && isRight && <CheckCircle2 className="h-5 w-5 text-emerald-950" />}
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>
    );
  }

  // Lobby Screen
  if (!room) {
    return (
      <div className="animate-screen-enter flex min-h-dvh w-full flex-col px-4 py-4 sm:px-6 max-w-md mx-auto">
        <header className="flex items-center justify-between gap-3 mb-3">
          <button
            type="button"
            onClick={onBack}
            aria-label={ui.back}
            className="btn-3d btn-3d-purple flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl"
          >
            <ArrowRight className="h-6 w-6" />
          </button>
          <div className="text-center flex-1">
            <h2 className="text-2xl font-black text-amber-300">{ui.onlineTitle}</h2>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold mt-0.5">
              {connected ? (
                <>
                  <Wifi className="h-3.5 w-3.5 text-emerald-300" />
                  <span className="text-emerald-300">متصل به سرور زنده</span>
                </>
              ) : (
                <>
                  <WifiOff className="h-3.5 w-3.5 text-amber-300" />
                  <span className="text-amber-300">در حال اتصال...</span>
                </>
              )}
            </div>
          </div>
          <div className="w-12" />
        </header>

        <div className="flex justify-center my-1.5">
          <QuizzyMascot
            mood={queued ? 'surprised' : connected ? 'happy' : 'thinking'}
            size="sm"
            equipped={equipped}
            speech={
              queued
                ? 'در صف پیدا کردن حریف واقعی هستیم...'
                : 'دونفره تصادفی، اتاق خصوصی یا مسابقه گروهی ۸ نفره!'
            }
          />
        </div>

        {/* Mode toggle */}
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-indigo-950/75 border border-violet-300/30 mb-3">
          <button
            type="button"
            onClick={() => setLobbyMode('duel')}
            className={`min-h-[42px] rounded-xl text-xs font-black flex items-center justify-center gap-1.5 ${
              lobbyMode === 'duel' ? 'bg-cyan-400 text-indigo-950' : 'text-indigo-200'
            }`}
          >
            <Swords className="h-4 w-4" />
            <span>دوئل دونفره</span>
          </button>
          <button
            type="button"
            onClick={() => setLobbyMode('group')}
            className={`min-h-[42px] rounded-xl text-xs font-black flex items-center justify-center gap-1.5 ${
              lobbyMode === 'group' ? 'bg-amber-400 text-indigo-950' : 'text-indigo-200'
            }`}
          >
            <Users className="h-4 w-4" />
            <span>گروهی (تا ۸ نفر)</span>
          </button>
        </div>

        {error && (
          <div className="mb-3 rounded-2xl border-2 border-rose-300/70 bg-rose-950/85 p-3 text-center text-xs font-bold text-rose-100">
            {error}
          </div>
        )}

        {/* Difficulty Selector shared */}
        <div className="grid grid-cols-3 gap-2 mb-3">
          {(['easy', 'medium', 'hard'] as Difficulty[]).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDifficulty(d)}
              className={`min-h-[40px] rounded-xl text-xs font-black border-2 transition-colors ${
                difficulty === d
                  ? 'bg-cyan-400 text-indigo-950 border-white'
                  : 'bg-indigo-950/70 text-indigo-200 border-violet-300/30'
              }`}
            >
              {d === 'easy' ? 'آسان' : d === 'medium' ? 'متوسط' : 'سخت'}
            </button>
          ))}
        </div>

        {lobbyMode === 'duel' ? (
          <div className="space-y-3">
            {/* Random Matchmaking */}
            <button
              type="button"
              onClick={handleQueueToggle}
              className={`btn-3d ${queued ? 'btn-3d-red' : 'btn-3d-green'} flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl text-base font-black`}
            >
              <Search className={`h-5 w-5 ${queued ? 'animate-pulse' : ''}`} />
              <span>{queued ? 'لغو جستجوی حریف تصادفی...' : 'پیدا کردن حریف تصادفی (آنلاین)'}</span>
            </button>

            {/* Create Private Room */}
            <section className="glass-stage rounded-3xl p-4">
              <h3 className="text-sm font-black text-white mb-2 flex items-center gap-2">
                <Plus className="h-4 w-4 text-yellow-300" />
                <span>ساخت اتاق خصوصی با دوست</span>
              </h3>
              <button
                type="button"
                onClick={handleCreate}
                className="btn-3d btn-3d-gold flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl text-base font-black"
              >
                <Users className="h-5 w-5" />
                <span>ایجاد اتاق مسابقه</span>
              </button>
            </section>

            {/* Join Room */}
            <section className="glass-stage rounded-3xl p-4">
              <h3 className="text-sm font-black text-white mb-2 flex items-center gap-2">
                <LogIn className="h-4 w-4 text-cyan-300" />
                <span>ورود با کد اتاق دوست</span>
              </h3>
              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={8}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value)}
                  placeholder="مثال: 4821"
                  className="flex-1 min-h-[48px] rounded-2xl border-2 border-cyan-300/45 bg-indigo-950/80 px-4 text-center text-lg font-black tracking-widest text-amber-300 placeholder:text-indigo-300/40 focus:border-cyan-200 focus:outline-none tabular-nums"
                />
                <button
                  type="button"
                  onClick={handleJoin}
                  className="btn-3d btn-3d-cyan min-h-[48px] rounded-2xl px-5 text-sm font-black whitespace-nowrap"
                >
                  ورود
                </button>
              </div>
            </section>
          </div>
        ) : (
          <div className="space-y-3">
            <section className="glass-stage rounded-3xl p-4">
              <h3 className="text-sm font-black text-amber-200 mb-1.5 flex items-center gap-2">
                <Users className="h-4 w-4" />
                <span>ایجاد اتاق مسابقه گروهی (۲ تا ۸ بازیکن)</span>
              </h3>
              <p className="text-[11px] text-violet-200/85 mb-3">
                کد اتاق را به دوستانت بده تا همه هم‌زمان وارد شوند و برای رتبه اول رقابت کنند.
              </p>
              <button
                type="button"
                onClick={handleCreateGroup}
                className="btn-3d btn-3d-gold flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl text-base font-black"
              >
                <Plus className="h-5 w-5" />
                <span>ساخت اتاق گروهی</span>
              </button>
            </section>

            <section className="glass-stage rounded-3xl p-4">
              <h3 className="text-sm font-black text-white mb-2 flex items-center gap-2">
                <LogIn className="h-4 w-4 text-cyan-300" />
                <span>ورود به اتاق گروهی</span>
              </h3>
              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={8}
                  value={groupJoinCode}
                  onChange={(e) => setGroupJoinCode(e.target.value.toUpperCase())}
                  placeholder="مثال: G4821"
                  className="flex-1 min-h-[48px] rounded-2xl border-2 border-amber-300/45 bg-indigo-950/80 px-4 text-center text-lg font-black tracking-widest text-amber-300 placeholder:text-indigo-300/40 focus:border-amber-200 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleJoinGroup}
                  className="btn-3d btn-3d-cyan min-h-[48px] rounded-2xl px-5 text-sm font-black whitespace-nowrap"
                >
                  ورود
                </button>
              </div>
            </section>
          </div>
        )}
      </div>
    );
  }

  // Waiting Room
  if (room.status === 'waiting') {
    return (
      <div className="animate-screen-enter flex min-h-dvh w-full flex-col items-center justify-center px-4 py-6 max-w-md mx-auto text-center">
        <QuizzyMascot mood="thinking" size="lg" equipped={equipped} speech="منتظر پیوستن دوستت هستیم!" />

        <div className="glass-stage w-full rounded-3xl p-6 mt-4">
          <div className="text-sm font-bold text-cyan-200 mb-2">کد اتاق مسابقه</div>
          <div className="text-5xl font-black text-amber-300 tracking-[0.25em] tabular-nums mb-4">
            {toFa(room.code)}
          </div>
          <button
            type="button"
            onClick={() => handleCopyCode(room.code)}
            className="btn-3d btn-3d-cyan flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl text-base font-black mb-3"
          >
            <Copy className="h-5 w-5" />
            <span>{copied ? 'کپی شد!' : 'کپی کد اتاق'}</span>
          </button>
          <p className="text-xs text-indigo-200/90 leading-relaxed">
            این کد ۴ رقمی را برای دوستت بفرست تا در بخش «ورود با کد اتاق» آن را وارد کند و مسابقه بلافاصله شروع شود.
          </p>
        </div>

        <button
          type="button"
          onClick={onBack}
          className="btn-3d btn-3d-purple mt-4 min-h-[48px] rounded-2xl px-6 text-sm font-extrabold"
        >
          لغو و بازگشت
        </button>
      </div>
    );
  }

  // Live Synchronized 1v1 Match
  const me = room.players.find((p) => p.id === playerId);
  const opp = room.players.find((p) => p.id !== playerId);
  const myMood: QuizzyMood =
    room.reveal && me?.lastAnswer
      ? me.lastAnswer.isCorrect
        ? 'happy'
        : 'sad'
      : 'thinking';

  return (
    <div className="animate-screen-enter flex min-h-dvh w-full flex-col px-3.5 py-3.5 sm:px-6 max-w-xl mx-auto">
      <div className="grid grid-cols-3 gap-2 items-center mb-3">
        <div className="rounded-2xl bg-indigo-950/80 border-2 border-cyan-300/60 p-2.5 text-center">
          <div className="text-[11px] font-bold text-cyan-200 truncate">{me?.name ?? 'شما'}</div>
          <div className="text-xl font-black text-amber-300 tabular-nums">{formatFaNumber(me?.score ?? 0)}</div>
          {me?.hasAnsweredCurrent && !room.reveal && (
            <div className="text-[10px] font-bold text-emerald-300">ثبت شد</div>
          )}
        </div>

        <div className="text-center">
          <div className="text-xs font-bold text-indigo-200 tabular-nums">
            سؤال {toFa(room.currentIndex + 1)}/{toFa(room.totalQuestions)}
          </div>
          <div className={`text-2xl font-black tabular-nums ${timeLeft <= 5 ? 'text-rose-400 animate-timer-pulse' : 'text-cyan-200'}`}>
            {room.reveal ? '—' : toFa(timeLeft)}
          </div>
        </div>

        <div className="rounded-2xl bg-indigo-950/80 border-2 border-fuchsia-300/60 p-2.5 text-center">
          <div className="text-[11px] font-bold text-fuchsia-200 truncate">{opp?.name ?? 'حریف'}</div>
          <div className="text-xl font-black text-white tabular-nums">{formatFaNumber(opp?.score ?? 0)}</div>
          <div className="text-[10px] font-bold text-indigo-200">
            {!opp?.connected ? 'قطع اتصال' : opp?.hasAnsweredCurrent ? 'جواب داد' : 'در حال فکر'}
          </div>
        </div>
      </div>

      <div className="flex justify-center my-1">
        <QuizzyMascot mood={myMood} size="sm" equipped={equipped} />
      </div>

      {room.question && (
        <>
          <section className="glass-stage rounded-3xl p-4 sm:p-5 mb-3 text-center">
            <h2 className="text-lg sm:text-xl font-extrabold text-white leading-relaxed">
              {room.question.question}
            </h2>
          </section>

          <div className="grid grid-cols-1 gap-2.5 mb-3">
            {room.question.options.map((opt, idx) => {
              const myAns = me?.lastAnswer?.optionIndex;
              const isSelected = myAns === idx;
              const isRight = room.reveal && room.question?.correctIndex === idx;
              const cls = room.reveal
                ? isRight
                  ? 'btn-3d-green'
                  : isSelected
                    ? 'btn-3d-red'
                    : 'btn-3d-option opacity-45'
                : isSelected
                  ? 'btn-3d-cyan'
                  : 'btn-3d-option';

              return (
                <button
                  key={`${room.question?.id}-${idx}`}
                  type="button"
                  disabled={room.reveal || Boolean(me?.hasAnsweredCurrent)}
                  onClick={() => handleAnswer(idx)}
                  className={`btn-3d ${cls} flex min-h-[54px] items-center justify-between gap-3 rounded-2xl px-4 py-3 text-right`}
                >
                  <span className="flex items-center gap-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/20 text-sm font-black">
                      {OPTION_LETTERS[idx]}
                    </span>
                    <span className="font-bold">{opt}</span>
                  </span>
                  {room.reveal && isRight && <CheckCircle2 className="h-6 w-6 text-emerald-950" />}
                  {room.reveal && isSelected && !isRight && <XCircle className="h-6 w-6 text-white" />}
                </button>
              );
            })}
          </div>

          {room.reveal && room.question.explanation && (
            <div className="animate-pop-in rounded-2xl border-2 border-cyan-300/60 bg-indigo-950/90 p-3 text-xs sm:text-sm text-cyan-50 text-center">
              {room.question.explanation}
            </div>
          )}
        </>
      )}
    </div>
  );
}
