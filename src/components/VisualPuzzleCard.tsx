import { VisualPuzzleKind } from '../types/game';

interface VisualPuzzleCardProps {
  kind: VisualPuzzleKind;
  seed: number;
  flagCode?: string;
}

function StarShape({ x, y, r = 14 }: { x: number; y: number; r?: number }) {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const angle = (Math.PI * i) / 5 - Math.PI / 2;
    const rad = i % 2 === 0 ? r : r * 0.46;
    return `${x + Math.cos(angle) * rad},${y + Math.sin(angle) * rad}`;
  }).join(' ');
  return <polygon points={pts} fill="#fde047" stroke="#fef9c3" strokeWidth="1.5" />;
}

export function VisualPuzzleCard({ kind, seed, flagCode }: VisualPuzzleCardProps) {
  return (
    <div className="mx-auto mb-3 flex w-full max-w-[300px] items-center justify-center rounded-2xl border-2 border-cyan-300/45 bg-indigo-950/85 p-3 shadow-inner">
      <svg viewBox="0 0 240 120" className="w-full h-28 sm:h-32" role="img" aria-label={kind === 'flag_quiz' ? 'پرچم کشور' : 'معمای تصویری'}>
        {kind === 'shapes_count' && (() => {
          const coords =
            seed === 5
              ? [[45, 36], [120, 32], [195, 38], [80, 84], [160, 84]]
              : [[36, 30], [92, 30], [148, 30], [204, 30], [36, 86], [92, 86], [148, 86], [204, 86]];
          return coords.map(([x, y], i) => <StarShape key={i} x={x} y={y} r={16} />);
        })()}

        {kind === 'clock_read' && (() => {
          const hour = Math.floor(seed / 100);
          const min = seed % 100;
          const minAngle = (min / 60) * 360 - 90;
          const hourAngle = ((hour % 12) / 12) * 360 + (min / 60) * 30 - 90;
          const mx = 120 + Math.cos((minAngle * Math.PI) / 180) * 36;
          const my = 60 + Math.sin((minAngle * Math.PI) / 180) * 36;
          const hx = 120 + Math.cos((hourAngle * Math.PI) / 180) * 24;
          const hy = 60 + Math.sin((hourAngle * Math.PI) / 180) * 24;
          return (
            <g>
              <circle cx="120" cy="60" r="48" fill="#1e1b4b" stroke="#67e8f9" strokeWidth="5" />
              {[0, 3, 6, 9].map((n) => {
                const a = (n / 12) * 360 - 90;
                const tx = 120 + Math.cos((a * Math.PI) / 180) * 39;
                const ty = 60 + Math.sin((a * Math.PI) / 180) * 39;
                return <circle key={n} cx={tx} cy={ty} r="3" fill="#fde047" />;
              })}
              <line x1="120" y1="60" x2={hx} y2={hy} stroke="#fde047" strokeWidth="5.5" strokeLinecap="round" />
              <line x1="120" y1="60" x2={mx} y2={my} stroke="#67e8f9" strokeWidth="4" strokeLinecap="round" />
              <circle cx="120" cy="60" r="4.5" fill="#fff" />
            </g>
          );
        })()}

        {kind === 'color_pattern' && (() => {
          const colors =
            seed === 1
              ? ['#a855f7', '#22d3ee', '#a855f7', null]
              : ['#38bdf8', '#f472b6', '#fde047', '#38bdf8', '#f472b6', null];
          const step = 200 / colors.length;
          return colors.map((c, i) => {
            const cx = 20 + step * i + step / 2;
            return c ? (
              <circle key={i} cx={cx} cy="60" r={Math.min(20, step * 0.36)} fill={c} stroke="#fff" strokeWidth="2.5" />
            ) : (
              <g key={i}>
                <circle cx={cx} cy="60" r={Math.min(20, step * 0.36)} fill="none" stroke="#fde047" strokeWidth="3" strokeDasharray="5 4" />
                <text x={cx} y="66" textAnchor="middle" fill="#fde047" fontSize="20" fontWeight="bold">؟</text>
              </g>
            );
          });
        })()}

        {kind === 'fraction_pie' && (
          <g transform="translate(120 60)">
            <circle r="46" fill="#312e81" stroke="#c4b5fd" strokeWidth="3" />
            {/* 4 quadrants */}
            {seed >= 1 && <path d="M0,0 L0,-46 A46,46 0 0,1 46,0 Z" fill="#22d3ee" />}
            {seed >= 2 && <path d="M0,0 L46,0 A46,46 0 0,1 0,46 Z" fill="#22d3ee" />}
            {seed >= 3 && <path d="M0,0 L0,46 A46,46 0 0,1 -46,0 Z" fill="#22d3ee" />}
            <line x1="-46" y1="0" x2="46" y2="0" stroke="#e0f2fe" strokeWidth="2.5" />
            <line x1="0" y1="-46" x2="0" y2="46" stroke="#e0f2fe" strokeWidth="2.5" />
          </g>
        )}

        {kind === 'arrow_next' && (
          <g>
            {[0, 90, 180].map((rot, idx) => (
              <g key={rot} transform={`translate(${45 + idx * 54} 60) rotate(${rot})`}>
                <path d="M0 -22 L14 0 L6 0 L6 20 L-6 20 L-6 0 L-14 0 Z" fill="#67e8f9" stroke="#e0f2fe" strokeWidth="2" />
              </g>
            ))}
            <g transform="translate(204 60)">
              <rect x="-18" y="-22" width="36" height="44" rx="10" fill="none" stroke="#fde047" strokeWidth="3" strokeDasharray="5 4" />
              <text x="0" y="8" textAnchor="middle" fill="#fde047" fontSize="22" fontWeight="bold">؟</text>
            </g>
          </g>
        )}

        {kind === 'dots_math' && (
          <g>
            {[1, 2, 3, 4].map((n, grpIdx) => {
              const baseX = 24 + grpIdx * 52;
              const dots = [];
              for (let row = 0; row < n; row += 1) {
                for (let col = 0; col <= row; col += 1) {
                  const dx = baseX + col * 10 - (row * 5);
                  const dy = 88 - (n - 1 - row) * 10;
                  dots.push(<circle key={`${row}-${col}`} cx={dx} cy={dy} r="3.8" fill="#fde047" />);
                }
              }
              return <g key={n}>{dots}</g>;
            })}
            <text x="220" y="72" textAnchor="middle" fill="#67e8f9" fontSize="24" fontWeight="bold">؟</text>
          </g>
        )}

        {kind === 'balance_scale' && (
          <g>
            <polygon points="120,96 104,112 136,112" fill="#94a3b8" />
            <rect x="44" y="64" width="152" height="7" rx="3.5" fill="#e2e8f0" />
            <StarShape x={62} y={48} r={12} />
            <StarShape x={90} y={48} r={12} />
            {[152, 168, 184, 152, 168, 184].map((cx, i) => (
              <circle key={i} cx={cx} cy={i < 3 ? 52 : 36} r="6.5" fill="#38bdf8" stroke="#e0f2fe" strokeWidth="1.5" />
            ))}
          </g>
        )}

        {kind === 'triangle_count' && (
          <g>
            <polygon points="120,16 48,104 192,104" fill="#312e81" stroke="#67e8f9" strokeWidth="4" />
            <polygon points="120,104 84,60 156,60" fill="rgba(250,204,21,0.28)" stroke="#fde047" strokeWidth="3.5" />
          </g>
        )}

        {kind === 'flag_quiz' && (() => {
          const code = (flagCode || '').toUpperCase();
          return (
            <g>
              <rect x="30" y="6" width="180" height="108" rx="8" fill="#1e293b" stroke="#e2e8f0" strokeWidth="3" />
              <clipPath id={`flag-clip-${code}`}>
                <rect x="31" y="7" width="178" height="106" rx="7" />
              </clipPath>
              <g clipPath={`url(#flag-clip-${code})`}>
                {code === 'JP' && (
                  <>
                    <rect x="30" y="6" width="180" height="108" fill="#ffffff" />
                    <circle cx="120" cy="60" r="30" fill="#bc002d" />
                  </>
                )}
                {code === 'FR' && (
                  <>
                    <rect x="30" y="6" width="60" height="108" fill="#002395" />
                    <rect x="90" y="6" width="60" height="108" fill="#ffffff" />
                    <rect x="150" y="6" width="60" height="108" fill="#ed2939" />
                  </>
                )}
                {code === 'IT' && (
                  <>
                    <rect x="30" y="6" width="60" height="108" fill="#009246" />
                    <rect x="90" y="6" width="60" height="108" fill="#ffffff" />
                    <rect x="150" y="6" width="60" height="108" fill="#ce2b37" />
                  </>
                )}
                {code === 'BE' && (
                  <>
                    <rect x="30" y="6" width="60" height="108" fill="#111827" />
                    <rect x="90" y="6" width="60" height="108" fill="#facc15" />
                    <rect x="150" y="6" width="60" height="108" fill="#ef4444" />
                  </>
                )}
                {code === 'IE' && (
                  <>
                    <rect x="30" y="6" width="60" height="108" fill="#169b62" />
                    <rect x="90" y="6" width="60" height="108" fill="#ffffff" />
                    <rect x="150" y="6" width="60" height="108" fill="#ff883e" />
                  </>
                )}
                {code === 'DE' && (
                  <>
                    <rect x="30" y="6" width="180" height="36" fill="#111827" />
                    <rect x="30" y="42" width="180" height="36" fill="#dd0000" />
                    <rect x="30" y="78" width="180" height="36" fill="#ffce00" />
                  </>
                )}
                {code === 'NL' && (
                  <>
                    <rect x="30" y="6" width="180" height="36" fill="#ae1c28" />
                    <rect x="30" y="42" width="180" height="36" fill="#ffffff" />
                    <rect x="30" y="78" width="180" height="36" fill="#21468b" />
                  </>
                )}
                {code === 'RU' && (
                  <>
                    <rect x="30" y="6" width="180" height="36" fill="#ffffff" />
                    <rect x="30" y="42" width="180" height="36" fill="#0039a6" />
                    <rect x="30" y="78" width="180" height="36" fill="#d52b1e" />
                  </>
                )}
                {code === 'AT' && (
                  <>
                    <rect x="30" y="6" width="180" height="36" fill="#ed2939" />
                    <rect x="30" y="42" width="180" height="36" fill="#ffffff" />
                    <rect x="30" y="78" width="180" height="36" fill="#ed2939" />
                  </>
                )}
                {code === 'HU' && (
                  <>
                    <rect x="30" y="6" width="180" height="36" fill="#ce2939" />
                    <rect x="30" y="42" width="180" height="36" fill="#ffffff" />
                    <rect x="30" y="78" width="180" height="36" fill="#477050" />
                  </>
                )}
                {code === 'IR' && (
                  <>
                    <rect x="30" y="6" width="180" height="36" fill="#239f40" />
                    <rect x="30" y="42" width="180" height="36" fill="#ffffff" />
                    <rect x="30" y="78" width="180" height="36" fill="#da0000" />
                    <circle cx="120" cy="60" r="10" fill="none" stroke="#da0000" strokeWidth="3" />
                    <line x1="120" y1="47" x2="120" y2="73" stroke="#da0000" strokeWidth="3" />
                  </>
                )}
                {code === 'UA' && (
                  <>
                    <rect x="30" y="6" width="180" height="54" fill="#005bbb" />
                    <rect x="30" y="60" width="180" height="54" fill="#ffd500" />
                  </>
                )}
                {code === 'PL' && (
                  <>
                    <rect x="30" y="6" width="180" height="54" fill="#ffffff" />
                    <rect x="30" y="60" width="180" height="54" fill="#dc143c" />
                  </>
                )}
                {code === 'ID' && (
                  <>
                    <rect x="30" y="6" width="180" height="54" fill="#ce1126" />
                    <rect x="30" y="60" width="180" height="54" fill="#ffffff" />
                  </>
                )}
                {code === 'SE' && (
                  <>
                    <rect x="30" y="6" width="180" height="108" fill="#006aa7" />
                    <rect x="78" y="6" width="22" height="108" fill="#fecc00" />
                    <rect x="30" y="49" width="180" height="22" fill="#fecc00" />
                  </>
                )}
                {code === 'FI' && (
                  <>
                    <rect x="30" y="6" width="180" height="108" fill="#ffffff" />
                    <rect x="78" y="6" width="24" height="108" fill="#003580" />
                    <rect x="30" y="48" width="180" height="24" fill="#003580" />
                  </>
                )}
                {code === 'DK' && (
                  <>
                    <rect x="30" y="6" width="180" height="108" fill="#c60c30" />
                    <rect x="78" y="6" width="18" height="108" fill="#ffffff" />
                    <rect x="30" y="51" width="180" height="18" fill="#ffffff" />
                  </>
                )}
                {code === 'CH' && (
                  <>
                    <rect x="30" y="6" width="180" height="108" fill="#d52b1e" />
                    <rect x="108" y="28" width="24" height="64" fill="#ffffff" />
                    <rect x="88" y="48" width="64" height="24" fill="#ffffff" />
                  </>
                )}
                {code === 'AE' && (
                  <>
                    <rect x="75" y="6" width="135" height="36" fill="#00732f" />
                    <rect x="75" y="42" width="135" height="36" fill="#ffffff" />
                    <rect x="75" y="78" width="135" height="36" fill="#111827" />
                    <rect x="30" y="6" width="45" height="108" fill="#ff0000" />
                  </>
                )}
                {code === 'TH' && (
                  <>
                    <rect x="30" y="6" width="180" height="18" fill="#a51931" />
                    <rect x="30" y="24" width="180" height="18" fill="#f4f5f8" />
                    <rect x="30" y="42" width="180" height="36" fill="#2d2a4a" />
                    <rect x="30" y="78" width="180" height="18" fill="#f4f5f8" />
                    <rect x="30" y="96" width="180" height="18" fill="#a51931" />
                  </>
                )}
              </g>
            </g>
          );
        })()}
      </svg>
    </div>
  );
}
