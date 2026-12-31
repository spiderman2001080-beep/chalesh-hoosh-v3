import { MatchRecord } from '../types/game';
import { formatFaNumber, toFa } from '../utils/persian';

interface ProgressChartProps {
  history: MatchRecord[];
}

export function ProgressChart({ history }: ProgressChartProps) {
  const recent = [...history].slice(0, 12).reverse();

  if (recent.length < 2) {
    return (
      <div className="rounded-2xl border border-white/15 bg-indigo-950/50 p-4 text-center text-xs font-bold text-violet-200/80">
        برای نمایش نمودار پیشرفت واقعی، حداقل ۲ مسابقه دیگر بازی کن.
      </div>
    );
  }

  const width = 340;
  const height = 140;
  const padX = 18;
  const padY = 18;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const maxScore = Math.max(100, ...recent.map((r) => r.score));
  const points = recent.map((item, idx) => {
    const x = padX + (idx / Math.max(1, recent.length - 1)) * innerW;
    const yScore = padY + innerH - (item.score / maxScore) * innerH;
    const acc = item.totalQuestions > 0 ? item.correctCount / item.totalQuestions : 0;
    const yAcc = padY + innerH - acc * innerH;
    return { x, yScore, yAcc, score: item.score, acc: Math.round(acc * 100) };
  });

  const scoreLine = points.map((p) => `${p.x.toFixed(1)},${p.yScore.toFixed(1)}`).join(' ');
  const accLine = points.map((p) => `${p.x.toFixed(1)},${p.yAcc.toFixed(1)}`).join(' ');
  const scoreArea = `${padX},${padY + innerH} ${scoreLine} ${points[points.length - 1].x.toFixed(1)},${padY + innerH}`;

  const avgScore = Math.round(recent.reduce((s, r) => s + r.score, 0) / recent.length);
  const avgAcc = Math.round(
    (recent.reduce(
      (s, r) => s + (r.totalQuestions > 0 ? r.correctCount / r.totalQuestions : 0),
      0,
    ) /
      recent.length) *
      100,
  );

  return (
    <div className="rounded-3xl border border-cyan-300/35 bg-indigo-950/65 p-3.5">
      <div className="flex items-center justify-between gap-2 mb-2 text-[11px] font-black">
        <span className="text-cyan-200">نمودار پیشرفت ({toFa(recent.length)} مسابقه اخیر)</span>
        <div className="flex items-center gap-3 tabular-nums">
          <span className="flex items-center gap-1 text-amber-300">
            <span className="h-2 w-2 rounded-full bg-amber-300" />
            میانگین امتیاز: {formatFaNumber(avgScore)}
          </span>
          <span className="flex items-center gap-1 text-emerald-300">
            <span className="h-2 w-2 rounded-full bg-emerald-300" />
            دقت: {toFa(avgAcc)}٪
          </span>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-36 overflow-visible"
        role="img"
        aria-label="نمودار امتیاز و دقت در مسابقات اخیر"
      >
        <defs>
          <linearGradient id="scoreGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fbbf24" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#fbbf24" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {[0, 0.5, 1].map((t) => {
          const y = padY + innerH * t;
          return (
            <line
              key={t}
              x1={padX}
              x2={width - padX}
              y1={y}
              y2={y}
              stroke="rgba(196,181,253,0.18)"
              strokeDasharray="4 4"
            />
          );
        })}

        <polygon points={scoreArea} fill="url(#scoreGrad)" />
        <polyline
          points={scoreLine}
          fill="none"
          stroke="#fbbf24"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <polyline
          points={accLine}
          fill="none"
          stroke="#34d399"
          strokeWidth="2"
          strokeDasharray="5 3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {points.map((p, i) => (
          <g key={i}>
            <circle cx={p.x} cy={p.yScore} r="3.5" fill="#fde68a" stroke="#451a03" strokeWidth="1" />
            <circle cx={p.x} cy={p.yAcc} r="2.3" fill="#6ee7b7" />
          </g>
        ))}
      </svg>
    </div>
  );
}
