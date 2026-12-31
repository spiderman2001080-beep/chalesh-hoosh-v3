import { useEffect, useState } from 'react';
import {
  Briefcase,
  DoorOpen,
  Eye,
  KeyRound,
  Lightbulb,
  Lock,
  Sparkles,
  Unlock,
  X,
} from 'lucide-react';
import { ESCAPE_ROOMS, EscapeHotspot, EscapeRoomSpec } from '../../data/escapeRooms';
import { GamesSuiteState } from '../../types/gamesSuite';
import { toFa } from '../../utils/persian';
import { suiteAudio } from '../../utils/suiteAudio';
import { SuiteCompleteModal, SuiteLevelMap, SuiteTopBar } from '../games/SuiteChrome';

interface SuiteGameScreenProps {
  suiteState: GamesSuiteState;
  coins: number;
  isOwnerVerified?: boolean;
  syncStatus: 'offline' | 'syncing' | 'synced';
  onSpendCoins: (amount: number) => boolean;
  onCompleteLevel: (
    gameId: 'escape',
    levelId: string,
    levelIndex: number,
    totalLevels: number,
    result: { score: number; stars: 1 | 2 | 3; coinsEarned: number; xpEarned: number; moves?: number; timeSec?: number },
  ) => void;
  onExit: () => void;
  registerBackHandler?: (fn: (() => boolean) | null) => void;
}

const HINT_COST = 25;

function EscapeRoomScene({
  room,
  collectedItems,
  foundClues,
  doorOpen,
  onHotspot,
}: {
  room: EscapeRoomSpec;
  collectedItems: string[];
  foundClues: string[];
  doorOpen: boolean;
  onHotspot: (h: EscapeHotspot) => void;
}) {
  const { palette } = room;
  return (
    <div className="relative w-full overflow-hidden rounded-3xl border-2 border-white/25 shadow-2xl select-none">
      <svg viewBox="0 0 400 260" className="block h-auto w-full" role="img" aria-label={room.title}>
        <defs>
          <linearGradient id={`wall-${room.id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={palette.wallTop} />
            <stop offset="100%" stopColor={palette.wallBottom} />
          </linearGradient>
          <radialGradient id={`glow-${room.id}`} cx="50%" cy="35%" r="55%">
            <stop offset="0%" stopColor={palette.glow} stopOpacity="0.28" />
            <stop offset="100%" stopColor={palette.glow} stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Walls & Floor */}
        <rect x="0" y="0" width="400" height="190" fill={`url(#wall-${room.id})`} />
        <polygon points="0,190 400,190 400,260 0,260" fill={palette.floor} />
        <line x1="0" y1="190" x2="400" y2="190" stroke={palette.accent} strokeOpacity="0.35" strokeWidth="2" />
        <rect x="0" y="0" width="400" height="260" fill={`url(#glow-${room.id})`} />

        {/* Subtle floor perspective lines */}
        {[50, 120, 200, 280, 350].map((x) => (
          <line key={x} x1={x} y1="190" x2={x + (x - 200) * 0.35} y2="260" stroke="#000" strokeOpacity="0.22" strokeWidth="1.5" />
        ))}

        {/* Room-specific bespoke multi-layer artwork */}
        {room.sceneKind === 'library' && (
          <g>
            {/* Arch Door */}
            <path d="M110,190 L110,104 Q136,78 162,104 L162,190 Z" fill={doorOpen ? '#fef08a' : '#4a2c1d'} stroke={palette.accent} strokeWidth="3" />
            {!doorOpen && <circle cx="150" cy="146" r="4" fill={palette.accent} />}
            {/* Bookshelf */}
            <rect x="176" y="42" width="110" height="112" rx="6" fill="#3a2114" stroke="#854d0e" strokeWidth="2" />
            {[68, 96, 124].map((ry) => (
              <line key={ry} x1="178" y1={ry} x2="284" y2={ry} stroke="#713f12" strokeWidth="3" />
            ))}
            {[186, 198, 210, 222, 234, 246, 258].map((bx, i) => (
              <rect key={bx} x={bx} y="74" width="9" height="21" rx="1.5" fill={i % 2 === 0 ? '#0284c7' : '#38bdf8'} />
            ))}
            {/* Candle Table */}
            <rect x="46" y="156" width="56" height="44" rx="4" fill="#5c3621" />
            <rect x="74" y="128" width="10" height="28" rx="2" fill="#fef3c7" />
            <ellipse cx="79" cy="122" rx="5" ry="9" fill="#fbbf24" />
            {/* Wall Clock */}
            <circle cx="320" cy="68" r="24" fill="#fef3c7" stroke={palette.accent} strokeWidth="4" />
            <line x1="320" y1="68" x2="320" y2="52" stroke="#1e293b" strokeWidth="2.5" strokeLinecap="round" />
            <line x1="320" y1="68" x2="334" y2="75" stroke="#dc2626" strokeWidth="2" strokeLinecap="round" />
            {/* Desk Lamp / Magnifier */}
            <circle cx="312" cy="172" r="12" fill="none" stroke="#fde047" strokeWidth="3" />
            <line x1="320" y1="180" x2="332" y2="194" stroke="#92400e" strokeWidth="4" strokeLinecap="round" />
          </g>
        )}

        {room.sceneKind === 'alchemy' && (
          <g>
            {/* Shelf & Scroll box */}
            <rect x="172" y="56" width="108" height="46" rx="6" fill="#134e4a" stroke="#2dd4bf" strokeWidth="2" />
            <rect x="200" y="66" width="52" height="26" rx="4" fill="#fef3c7" stroke="#d97706" strokeWidth="2" />
            {/* Cauldron */}
            <ellipse cx="98" cy="172" rx="42" ry="26" fill="#1f2937" stroke="#4b5563" strokeWidth="2" />
            <ellipse cx="98" cy="154" rx="34" ry="8" fill="#14b8a6" />
            <path d="M84,186 Q98,204 112,186" fill="#f97316" />
            {/* Hanging Key */}
            <circle cx="64" cy="92" r="9" fill="none" stroke="#e2e8f0" strokeWidth="3" />
            <line x1="64" y1="101" x2="64" y2="120" stroke="#e2e8f0" strokeWidth="3" />
            {/* Steel Door */}
            <rect x="296" y="70" width="68" height="122" rx="10" fill={doorOpen ? '#99f6e4' : '#334155'} stroke="#2dd4bf" strokeWidth="3" />
            {!doorOpen && <circle cx="330" cy="132" r="14" fill="#0f172a" stroke="#2dd4bf" strokeWidth="2" />}
          </g>
        )}

        {room.sceneKind === 'clock' && (
          <g>
            {/* Big Gears */}
            <circle cx="96" cy="88" r="34" fill="none" stroke="#fbbf24" strokeWidth="10" strokeDasharray="10 6" />
            <circle cx="96" cy="88" r="16" fill="#78350f" stroke="#fde047" strokeWidth="3" />
            <text x="96" y="94" textAnchor="middle" fill="#fef08a" fontSize="14" fontWeight="900">41</text>
            {/* Table & Desk Clock */}
            <rect x="148" y="160" width="128" height="44" rx="6" fill="#451a03" stroke="#fbbf24" strokeWidth="1.5" />
            <circle cx="248" cy="154" r="20" fill="#fde68a" stroke="#b45309" strokeWidth="3" />
            <circle cx="168" cy="188" r="9" fill="#f59e0b" />
            {/* Safe Door */}
            <rect x="296" y="66" width="68" height="126" rx="10" fill={doorOpen ? '#fef08a' : '#312e81'} stroke="#fbbf24" strokeWidth="3" />
            {!doorOpen && <rect x="310" y="114" width="40" height="22" rx="4" fill="#0f172a" stroke="#fbbf24" strokeWidth="2" />}
          </g>
        )}

        {room.sceneKind === 'vault' && (
          <g>
            {/* Tile Pattern */}
            <rect x="160" y="88" width="80" height="104" rx="40" fill={doorOpen ? '#bae6fd' : '#0ea5e9'} fillOpacity={doorOpen ? 0.9 : 0.35} stroke="#38bdf8" strokeWidth="4" />
            <circle cx="200" cy="138" r="22" fill="#0f172a" stroke="#7dd3fc" strokeWidth="3" />
            {/* Hanging Lantern */}
            <line x1="200" y1="0" x2="200" y2="38" stroke="#fde047" strokeWidth="2" />
            <polygon points="184,38 216,38 222,68 178,68" fill="#fbbf24" stroke="#fef08a" strokeWidth="2" />
            {/* Turquoise Gem */}
            <polygon points="80,154 96,172 80,190 64,172" fill="#2dd4bf" stroke="#ccfbf1" strokeWidth="2" />
            {/* Jewel Chest */}
            <rect x="284" y="148" width="58" height="40" rx="6" fill="#78350f" stroke="#fbbf24" strokeWidth="2.5" />
          </g>
        )}

        {room.sceneKind === 'observatory' && (
          <g>
            {/* Dome Stars */}
            {[[60, 42], [118, 28], [210, 32], [295, 24], [340, 56], [170, 58]].map(([sx, sy], i) => (
              <circle key={i} cx={sx} cy={sy} r={i % 2 === 0 ? 2.5 : 1.5} fill="#fef08a" />
            ))}
            {/* Star Map */}
            <rect x="44" y="56" width="56" height="48" rx="4" fill="#1e1b4b" stroke="#a78bfa" strokeWidth="2" />
            <polyline points="56,90 72,70 88,82" fill="none" stroke="#fde047" strokeWidth="1.5" />
            {/* Telescope */}
            <line x1="144" y1="128" x2="122" y2="194" stroke="#94a3b8" strokeWidth="4" />
            <line x1="144" y1="128" x2="168" y2="194" stroke="#94a3b8" strokeWidth="4" />
            <rect x="110" y="96" width="76" height="22" rx="6" transform="rotate(-24 148 107)" fill="#c4b5fd" stroke="#fff" strokeWidth="2" />
            {/* Lens */}
            <circle cx="312" cy="176" r="14" fill="#38bdf8" fillOpacity="0.6" stroke="#fde047" strokeWidth="3" />
            {/* Dome Door */}
            <path d="M264,190 L264,96 Q296,62 328,96 L328,190 Z" fill={doorOpen ? '#ddd6fe' : '#1e1b4b'} stroke="#a78bfa" strokeWidth="3" />
          </g>
        )}

        {room.sceneKind === 'mirrors' && (
          <g>
            {/* Three Mirrors */}
            <rect x="48" y="64" width="64" height="92" rx="20" fill="#38bdf8" fillOpacity="0.25" stroke="#f472b6" strokeWidth="3" />
            <text x="80" y="116" textAnchor="middle" fill="#fbcfe8" fontSize="24" fontWeight="900">29</text>
            <rect x="176" y="54" width="66" height="98" rx="22" fill="#e879f9" fillOpacity="0.22" stroke="#fde047" strokeWidth="3" />
            {/* Prism */}
            <polygon points="200,168 220,204 180,204" fill="#a5f3fc" fillOpacity="0.85" stroke="#fff" strokeWidth="2" />
            {/* Final Door */}
            <rect x="296" y="68" width="68" height="124" rx="12" fill={doorOpen ? '#fbcfe8' : '#3b0764'} stroke="#f472b6" strokeWidth="3" />
            {!doorOpen && <circle cx="330" cy="130" r="12" fill="#fde047" />}
          </g>
        )}

        {/* Interactive Hotspot Pins */}
        {room.hotspots.map((h) => {
          const cx = (h.x / 100) * 400;
          const cy = (h.y / 100) * 260;
          const collected = Boolean(h.givesItemId && collectedItems.includes(h.givesItemId));
          const cluesDone = foundClues.includes(h.id);
          const color =
            h.kind === 'door'
              ? '#fbbf24'
              : h.kind === 'item'
                ? collected
                  ? '#34d399'
                  : '#22d3ee'
                : cluesDone
                  ? '#34d399'
                  : '#fde047';
          return (
            <g
              key={h.id}
              onClick={() => onHotspot(h)}
              style={{ cursor: 'pointer' }}
              role="button"
              aria-label={h.label}
            >
              <circle cx={cx} cy={cy} r="22" fill="transparent" />
              <circle cx={cx} cy={cy} r="13" fill="rgba(15,23,42,0.72)" stroke={color} strokeWidth="2.5" />
              <circle cx={cx} cy={cy} r="4.5" fill={color} />
              <rect x={cx - 34} y={cy + 16} width="68" height="16" rx="6" fill="rgba(15,23,42,0.82)" />
              <text x={cx} y={cy + 27.5} textAnchor="middle" fill="#fff" fontSize="8.5" fontWeight="800">
                {h.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function EscapeScreen({
  suiteState,
  coins,
  isOwnerVerified,
  syncStatus,
  onSpendCoins,
  onCompleteLevel,
  onExit,
  registerBackHandler,
}: SuiteGameScreenProps) {
  const [view, setView] = useState<'map' | 'play'>('map');
  const [roomIdx, setRoomIdx] = useState(0);
  const [collectedItems, setCollectedItems] = useState<string[]>([]);
  const [itemNames, setItemNames] = useState<Record<string, string>>({});
  const [foundClues, setFoundClues] = useState<string[]>([]);
  const [popup, setPopup] = useState<{ title: string; body: string; kind: 'clue' | 'item' | 'warn' } | null>(null);
  const [lockOpen, setLockOpen] = useState(false);
  const [codeInput, setCodeInput] = useState('');
  const [lockShake, setLockShake] = useState(false);
  const [doorOpen, setDoorOpen] = useState(false);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [revealedHints, setRevealedHints] = useState<string[]>([]);
  const [startMs, setStartMs] = useState(Date.now());
  const [completeData, setCompleteData] = useState<{ score: number; stars: 1 | 2 | 3; coinsEarned: number; xpEarned: number } | null>(null);

  const room = ESCAPE_ROOMS[roomIdx];
  const progress = suiteState.games.escape;

  useEffect(() => {
    if (!registerBackHandler) return;
    const h = () => {
      if (lockOpen) {
        setLockOpen(false);
        return true;
      }
      if (popup) {
        setPopup(null);
        return true;
      }
      if (view === 'play') {
        setView('map');
        return true;
      }
      onExit();
      return true;
    };
    registerBackHandler(h);
    return () => registerBackHandler(null);
  }, [registerBackHandler, lockOpen, popup, view, onExit]);

  const startRoom = (idx: number) => {
    suiteAudio.tap();
    setRoomIdx(idx);
    setCollectedItems([]);
    setItemNames({});
    setFoundClues([]);
    setPopup(null);
    setLockOpen(false);
    setCodeInput('');
    setDoorOpen(false);
    setHintsUsed(0);
    setRevealedHints([]);
    setStartMs(Date.now());
    setCompleteData(null);
    setView('play');
  };

  const handleHotspot = (h: EscapeHotspot) => {
    if (doorOpen) return;
    if (h.kind === 'door') {
      suiteAudio.lockClick();
      setCodeInput('');
      setLockOpen(true);
      return;
    }

    if (h.requiresItemId && !collectedItems.includes(h.requiresItemId)) {
      suiteAudio.wrong();
      setPopup({
        title: 'نیاز به ابزار!',
        body: 'برای بررسی دقیق اینجا، ابتدا ابزار پنهان‌شده داخل اتاق را پیدا کن.',
        kind: 'warn',
      });
      return;
    }

    if (h.kind === 'item' && h.givesItemId) {
      if (collectedItems.includes(h.givesItemId)) {
        setPopup({ title: h.label, body: 'این ابزار قبلاً به کوله‌پشتی تو اضافه شده است.', kind: 'item' });
        return;
      }
      suiteAudio.clue();
      setCollectedItems((p) => [...p, h.givesItemId!]);
      setItemNames((p) => ({ ...p, [h.givesItemId!]: h.givesItemName || h.label }));
      setPopup({ title: h.title, body: h.description, kind: 'item' });
      return;
    }

    suiteAudio.clue();
    setFoundClues((p) => (p.includes(h.id) ? p : [...p, h.id]));
    setPopup({ title: h.title, body: h.description, kind: 'clue' });
  };

  const submitLock = () => {
    if (codeInput === room.solution) {
      suiteAudio.unlock();
      setLockOpen(false);
      setDoorOpen(true);
      const elapsedSec = Math.max(5, Math.round((Date.now() - startMs) / 1000));
      const stars: 1 | 2 | 3 = hintsUsed === 0 ? 3 : hintsUsed === 1 ? 2 : 1;
      const score = Math.max(250, 900 - hintsUsed * 160 - Math.min(260, elapsedSec));
      window.setTimeout(() => {
        suiteAudio.complete();
        onCompleteLevel('escape', room.id, roomIdx, ESCAPE_ROOMS.length, {
          score,
          stars,
          coinsEarned: room.rewardCoins,
          xpEarned: room.rewardXp,
          timeSec: elapsedSec,
        });
        setCompleteData({
          score,
          stars,
          coinsEarned: room.rewardCoins,
          xpEarned: room.rewardXp,
        });
      }, 650);
    } else {
      suiteAudio.wrong();
      setLockShake(true);
      window.setTimeout(() => setLockShake(false), 380);
    }
  };

  const handleUseHint = () => {
    const nextIdx = revealedHints.length;
    if (nextIdx >= room.hints.length) {
      setPopup({ title: 'همه سرنخ‌ها باز شده', body: room.hints[room.hints.length - 1], kind: 'clue' });
      return;
    }
    if (!isOwnerVerified && coins < HINT_COST) {
      suiteAudio.wrong();
      setPopup({ title: 'سکه کافی نیست', body: `برای راهنمایی ${toFa(HINT_COST)} سکه لازم است.`, kind: 'warn' });
      return;
    }
    if (!isOwnerVerified && !onSpendCoins(HINT_COST)) return;
    suiteAudio.hint();
    const hint = room.hints[nextIdx];
    setRevealedHints((p) => [...p, hint]);
    setHintsUsed((h) => h + 1);
    setPopup({ title: `راهنمایی ${toFa(nextIdx + 1)}`, body: hint, kind: 'clue' });
  };

  const appendLockToken = (tok: string) => {
    suiteAudio.lockClick();
    const maxLen = room.lockType === 'symbols' ? Array.from(room.solution).length : room.solution.length;
    const curArr = Array.from(codeInput);
    if (curArr.length >= maxLen) return;
    setCodeInput([...curArr, tok].join(''));
  };

  const backspaceLock = () => {
    suiteAudio.lockClick();
    const curArr = Array.from(codeInput);
    curArr.pop();
    setCodeInput(curArr.join(''));
  };

  return (
    <div className="animate-screen-enter flex min-h-dvh w-full flex-col">
      <SuiteTopBar
        title={view === 'play' ? `اتاق فرار · ${room.title}` : 'اتاق فرار'}
        subtitle={view === 'play' ? `اتاق ${toFa(room.number)} از ${toFa(ESCAPE_ROOMS.length)}` : '۶ اتاق داستانی و معمایی'}
        coins={coins}
        isOwnerVerified={isOwnerVerified}
        syncStatus={syncStatus}
        onBack={() => (view === 'play' ? setView('map') : onExit())}
      />

      {view === 'map' ? (
        <SuiteLevelMap
          gameTitle="اتاق فرار"
          gameDescription="سرنخ‌ها را کشف کن، ابزارها را بردار، قفل‌های عددی و نمادین را باز کن و از ۶ اتاق اسرارآمیز خارج شو."
          accentGradient="linear-gradient(135deg, #f59e0b, #b45309)"
          icon={<KeyRound className="h-8 w-8" />}
          items={ESCAPE_ROOMS.map((r) => ({
            id: r.id,
            number: r.number,
            title: r.title,
            tag: r.subtitle,
          }))}
          progress={progress}
          onSelectLevel={startRoom}
          onResume={() => startRoom(Math.min(progress.lastLevelIndex, ESCAPE_ROOMS.length - 1))}
        />
      ) : (
        <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-3 px-3 sm:px-4 pb-8">
          <div className="glass-stage rounded-2xl p-3 text-xs sm:text-sm font-medium themed-muted leading-relaxed">
            {room.story}
          </div>

          <div className={`transition-transform duration-500 ${doorOpen ? 'scale-[1.02]' : ''}`}>
            <EscapeRoomScene
              room={room}
              collectedItems={collectedItems}
              foundClues={foundClues}
              doorOpen={doorOpen}
              onHotspot={handleHotspot}
            />
          </div>

          {/* Inventory & Clue Progress */}
          <div className="glass-stage rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5 flex-wrap">
              <Briefcase className="h-4 w-4 text-cyan-300 shrink-0" />
              <span className="font-black themed-text">کوله‌پشتی:</span>
              {collectedItems.length === 0 ? (
                <span className="themed-muted">خالی</span>
              ) : (
                collectedItems.map((id) => (
                  <span
                    key={id}
                    className="rounded-lg border border-emerald-300/50 bg-emerald-500/20 px-2 py-0.5 font-bold text-emerald-200"
                  >
                    {itemNames[id] || id}
                  </span>
                ))
              )}
            </div>
            <div className="inline-flex items-center gap-1 font-bold text-amber-200 tabular-nums">
              <Eye className="h-4 w-4" />
              <span>سرنخ‌ها: {toFa(foundClues.length)}</span>
            </div>
          </div>

          {/* Actions */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleUseHint}
              className="btn-3d btn-3d-option flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl text-xs sm:text-sm font-black"
            >
              <Lightbulb className="h-4 w-4 text-amber-300" />
              <span>راهنمایی ({isOwnerVerified ? 'رایگان' : toFa(HINT_COST)})</span>
            </button>
            <button
              type="button"
              onClick={() => {
                suiteAudio.lockClick();
                setLockOpen(true);
              }}
              className="btn-3d btn-3d-gold flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl text-xs sm:text-sm font-black"
            >
              {doorOpen ? <DoorOpen className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
              <span>{doorOpen ? 'در باز شد!' : 'باز کردن قفل'}</span>
            </button>
          </div>

          {revealedHints.length > 0 && (
            <div className="glass-stage rounded-2xl p-3 space-y-1.5 text-xs">
              <div className="font-black text-amber-300">راهنمایی‌های بازشده:</div>
              {revealedHints.map((h, i) => (
                <div key={i} className="themed-muted">
                  • {h}
                </div>
              ))}
            </div>
          )}
        </main>
      )}

      {/* Clue / Item Popup */}
      {popup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="glass-stage animate-pop-in w-full max-w-sm rounded-3xl p-5 space-y-3 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-400/20 text-amber-300">
              {popup.kind === 'item' ? <Sparkles className="h-6 w-6" /> : <Eye className="h-6 w-6" />}
            </div>
            <h3 className="text-lg font-black themed-text">{popup.title}</h3>
            <p className="text-xs sm:text-sm themed-muted leading-relaxed">{popup.body}</p>
            <button
              type="button"
              onClick={() => setPopup(null)}
              className="btn-3d btn-3d-gold min-h-[44px] w-full rounded-2xl text-sm font-black"
            >
              باشه
            </button>
          </div>
        </div>
      )}

      {/* Lock Modal */}
      {lockOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className={`glass-stage w-full max-w-sm rounded-3xl p-5 space-y-4 ${lockShake ? 'vz-shake' : 'animate-pop-in'}`}>
            <div className="flex items-center justify-between">
              <h3 className="text-base sm:text-lg font-black themed-accent-text">{room.lockTitle}</h3>
              <button
                type="button"
                onClick={() => setLockOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-xs themed-muted">{room.lockPrompt}</p>

            {/* Code Display */}
            <div className="flex items-center justify-center gap-2 rounded-2xl border border-amber-300/45 bg-black/35 py-3 text-2xl font-black tracking-widest text-amber-200 tabular-nums" dir="ltr">
              {Array.from(room.solution).map((_, i) => {
                const ch = Array.from(codeInput)[i];
                return (
                  <span key={i} className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/25 bg-white/10">
                    {ch ?? '•'}
                  </span>
                );
              })}
            </div>

            {room.lockType === 'digits' ? (
              <div className="grid grid-cols-3 gap-2" dir="ltr">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '⌫'].map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => {
                      if (k === 'C') setCodeInput('');
                      else if (k === '⌫') backspaceLock();
                      else appendLockToken(k);
                    }}
                    className="btn-3d btn-3d-option min-h-[46px] rounded-xl text-base font-black"
                  >
                    {k}
                  </button>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                {(room.symbolChoices || []).map((sym) => (
                  <button
                    key={sym}
                    type="button"
                    onClick={() => appendLockToken(sym)}
                    className="btn-3d btn-3d-option min-h-[52px] rounded-xl text-2xl"
                  >
                    {sym}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={backspaceLock}
                  className="col-span-3 btn-3d btn-3d-red min-h-[42px] rounded-xl text-xs font-black"
                >
                  پاک کردن آخرین نماد
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={submitLock}
              className="btn-3d btn-3d-green flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl text-sm font-black"
            >
              <Unlock className="h-5 w-5" />
              <span>بررسی و بازکردن در</span>
            </button>
          </div>
        </div>
      )}

      <SuiteCompleteModal
        open={Boolean(completeData)}
        title={`فرار از «${room.title}» موفق بود!`}
        score={completeData?.score ?? 0}
        stars={completeData?.stars ?? 3}
        coinsEarned={completeData?.coinsEarned ?? 0}
        xpEarned={completeData?.xpEarned ?? 0}
        hasNext={roomIdx < ESCAPE_ROOMS.length - 1}
        onNext={() => startRoom(roomIdx + 1)}
        onReplay={() => startRoom(roomIdx)}
        onMap={() => {
          setCompleteData(null);
          setView('map');
        }}
      />
    </div>
  );
}
