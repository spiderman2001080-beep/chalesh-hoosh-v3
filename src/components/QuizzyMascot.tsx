import { useId } from 'react';
import { EYE_COLORS, SKIN_PALETTES } from '../data/shopCatalog';
import { EquippedCosmetics, QuizzyMood } from '../types/game';

interface QuizzyMascotProps {
  mood?: QuizzyMood;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  pixelSize?: number;
  hideShadow?: boolean;
  asDiv?: boolean;
  lite?: boolean;
  disableAura?: boolean;
  onTap?: () => void;
  speech?: string;
  className?: string;
  equipped?: Partial<EquippedCosmetics>;
}

const SIZE_MAP = {
  xs: 'w-14 h-14',
  sm: 'w-20 h-20',
  md: 'w-28 h-28',
  lg: 'w-38 h-38',
  xl: 'w-44 h-44 sm:w-52 sm:h-52',
};

export function QuizzyMascot({
  mood = 'idle',
  size = 'md',
  pixelSize,
  hideShadow = false,
  asDiv = false,
  lite = false,
  disableAura = false,
  onTap,
  speech,
  className = '',
  equipped,
}: QuizzyMascotProps) {
  const reactId = useId();
  const skinId = equipped?.skin ?? 'classic';
  const outfitId = equipped?.outfit ?? 'outfit_none';
  const eyeColorId = equipped?.eyeColor ?? 'eye_cyan';
  const effectId = equipped?.effect ?? 'fx_none';

  const palette = SKIN_PALETTES[skinId] ?? SKIN_PALETTES.classic;
  const baseEyeColor = EYE_COLORS[eyeColorId] ?? '#22d3ee';
  const uid = reactId.replace(/[^a-zA-Z0-9_-]/g, '');
  const glowFilterAttr = lite ? undefined : `url(#qz-glow-${uid})`;

  const animClass =
    mood === 'happy' || mood === 'laugh'
      ? 'animate-quizzy-happy'
      : mood === 'sad'
        ? 'animate-quizzy-sad'
        : mood === 'surprised'
          ? 'animate-quizzy-surprised'
          : mood === 'thinking'
            ? 'animate-quizzy-think'
            : 'animate-float-gentle';

  const antennaColor =
    mood === 'happy' || mood === 'laugh'
      ? '#fde047'
      : mood === 'sad'
        ? '#60a5fa'
        : mood === 'surprised'
          ? '#f472b6'
          : baseEyeColor;

  const eyeGlowColor =
    mood === 'sad' ? '#60a5fa' : mood === 'surprised' ? '#f9a8d4' : baseEyeColor;

  const armRotateLeft =
    mood === 'happy' || mood === 'laugh' ? -46 : mood === 'surprised' ? -56 : mood === 'sad' ? 28 : 8;
  const armRotateRight =
    mood === 'happy' || mood === 'laugh' ? 46 : mood === 'surprised' ? 56 : mood === 'sad' ? -28 : -8;

  const innerVisual = (
    <>
      {/* Equipped Glow / Aura */}
      {!disableAura && (
        <div
          aria-hidden="true"
          className={`absolute inset-1 rounded-full ${lite ? 'opacity-55' : 'blur-2xl opacity-70'} transition-colors duration-300`}
          style={{
            background:
              effectId === 'fx_vip_crown_aura'
                ? 'radial-gradient(circle, rgba(250,204,21,0.9) 0%, rgba(168,85,247,0.5) 48%, transparent 74%)'
                : effectId === 'fx_halo'
                  ? 'radial-gradient(circle, rgba(251,191,36,0.85) 0%, rgba(245,158,11,0.35) 55%, transparent 74%)'
                  : mood === 'happy' || mood === 'laugh'
                    ? 'radial-gradient(circle, rgba(250,204,21,0.72) 0%, rgba(34,211,238,0.4) 55%, transparent 74%)'
                    : mood === 'sad'
                      ? 'radial-gradient(circle, rgba(59,130,246,0.6) 0%, rgba(99,102,241,0.28) 60%, transparent 74%)'
                      : 'radial-gradient(circle, rgba(34,211,238,0.52) 0%, rgba(139,92,246,0.38) 58%, transparent 74%)',
          }}
        />
      )}

          <div
            className={`relative ${pixelSize ? '' : SIZE_MAP[size]} ${animClass}`}
            style={pixelSize ? { width: `${pixelSize}px`, height: `${pixelSize}px` } : undefined}
          >
            <svg
              viewBox="0 0 200 200"
              className={`w-full h-full ${lite ? '' : 'drop-shadow-[0_14px_20px_rgba(12,6,48,0.6)]'}`}
              style={lite ? { filter: 'drop-shadow(0 5px 8px rgba(12,6,48,0.5))' } : undefined}
              role="img"
              aria-label="ربات کوئیزی"
            >
              <defs>
                <radialGradient id={`qz-body-${uid}`} cx="35%" cy="28%" r="72%">
                  <stop offset="0%" stopColor={palette.body[0]} />
                  <stop offset="50%" stopColor={palette.body[1]} />
                  <stop offset="100%" stopColor={palette.body[2]} />
                </radialGradient>
                <radialGradient id={`qz-belly-${uid}`} cx="50%" cy="25%" r="80%">
                  <stop offset="0%" stopColor={palette.belly[0]} />
                  <stop offset="100%" stopColor={palette.belly[1]} />
                </radialGradient>
                <linearGradient id={`qz-ear-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor={palette.ear[0]} />
                  <stop offset="100%" stopColor={palette.ear[1]} />
                </linearGradient>
                <linearGradient id={`qz-visor-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#0f172a" />
                  <stop offset="100%" stopColor="#1e1b4b" />
                </linearGradient>
                {!lite && (
                  <filter id={`qz-glow-${uid}`} x="-40%" y="-40%" width="180%" height="180%">
                    <feGaussianBlur stdDeviation="3" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                )}
              </defs>

            {/* Equipped FX: Halo or Ring or Orbiting Stars */}
            {effectId === 'fx_ring' && (
              <ellipse
                cx="100"
                cy="112"
                rx="90"
                ry="28"
                fill="none"
                stroke="#22d3ee"
                strokeWidth="4"
                strokeDasharray="16 10"
                opacity="0.78"
                filter={glowFilterAttr}
                transform="rotate(-12 100 112)"
              />
            )}

            {effectId === 'fx_halo' && (
              <ellipse
                cx="100"
                cy="24"
                rx="38"
                ry="9"
                fill="none"
                stroke="#fde047"
                strokeWidth="5"
                filter={glowFilterAttr}
              />
            )}

            {effectId === 'fx_vip_crown_aura' && (
              <g filter={glowFilterAttr}>
                <ellipse
                  cx="100"
                  cy="112"
                  rx="92"
                  ry="32"
                  fill="none"
                  stroke="#fde047"
                  strokeWidth="4.5"
                  strokeDasharray="18 8"
                  opacity="0.92"
                  transform="rotate(-10 100 112)"
                />
                <ellipse
                  cx="100"
                  cy="112"
                  rx="84"
                  ry="24"
                  fill="none"
                  stroke="#c084fc"
                  strokeWidth="3"
                  opacity="0.82"
                  transform="rotate(14 100 112)"
                />
                <ellipse cx="100" cy="22" rx="42" ry="10" fill="none" stroke="#facc15" strokeWidth="4.5" />
                <path d="M18 42 L22 30 L26 42 L38 46 L26 50 L22 62 L18 50 L6 46 Z" fill="#fde047" />
                <path d="M174 36 L178 26 L182 36 L192 40 L182 44 L178 54 L174 44 L164 40 Z" fill="#e879f9" />
              </g>
            )}

            {(effectId === 'fx_stars' || mood === 'happy' || mood === 'laugh') && (
              <g filter={glowFilterAttr}>
                <path d="M24 46 L28 36 L32 46 L42 50 L32 54 L28 64 L24 54 L14 50 Z" fill="#fde047" />
                <path d="M170 40 L173 32 L176 40 L184 43 L176 46 L173 54 L170 46 L162 43 Z" fill="#22d3ee" />
                <circle cx="48" cy="24" r="4.5" fill="#f472b6" />
                <circle cx="152" cy="26" r="4" fill="#fde047" />
              </g>
            )}

            {/* VIP Golden Wings behind body */}
            {outfitId === 'vip_wings' && (
              <g filter={glowFilterAttr}>
                <path
                  d="M44 108 C8 76 4 44 26 38 C36 60 44 74 58 88 C30 88 18 104 16 124 C28 118 42 118 52 122 Z"
                  fill="#facc15"
                  stroke="#fef08a"
                  strokeWidth="2.5"
                />
                <path
                  d="M156 108 C192 76 196 44 174 38 C164 60 156 74 142 88 C170 88 182 104 184 124 C172 118 158 118 148 122 Z"
                  fill="#facc15"
                  stroke="#fef08a"
                  strokeWidth="2.5"
                />
              </g>
            )}

            {/* Hero Cape or VIP Imperial Cloak behind body */}
            {(outfitId === 'cape' || outfitId === 'vip_imperial_cloak') && (
              <path
                d="M42 126 Q100 112 158 126 L174 186 Q100 172 26 186 Z"
                fill={outfitId === 'vip_imperial_cloak' ? '#18181b' : '#e11d48'}
                stroke={outfitId === 'vip_imperial_cloak' ? '#facc15' : '#fde047'}
                strokeWidth="3.5"
              />
            )}

            {/* Surprised cues */}
            {mood === 'surprised' && (
              <g filter={glowFilterAttr}>
                <rect x="160" y="22" width="8" height="24" rx="4" fill="#fde047" transform="rotate(14 164 34)" />
                <circle cx="160" cy="54" r="4.5" fill="#fde047" />
              </g>
            )}

            {/* Antenna (hidden if wearing wizard hat or crown for cleaner silhouette) */}
            {outfitId !== 'wizard_hat' && outfitId !== 'crown' && outfitId !== 'vip_imperial_cloak' && (
              <g className="animate-antenna-glow">
                <path d="M100 44 L100 22" stroke="#c4b5fd" strokeWidth="7" strokeLinecap="round" />
                <circle cx="100" cy="18" r="11" fill={antennaColor} stroke="#fff" strokeWidth="2.5" />
                <circle cx="96" cy="14" r="3.5" fill="#ffffff" opacity="0.85" />
              </g>
            )}

            {/* Ear Pods */}
            <rect x="18" y="84" width="22" height="36" rx="11" fill={`url(#qz-ear-${uid})`} stroke="#e0f2fe" strokeWidth="2.5" />
            <rect x="160" y="84" width="22" height="36" rx="11" fill={`url(#qz-ear-${uid})`} stroke="#e0f2fe" strokeWidth="2.5" />

            {/* Left Arm */}
            <g
              style={{
                transform: `rotate(${armRotateLeft}deg)`,
                transformOrigin: '42px 136px',
                transition: 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            >
              <rect x="14" y="128" width="32" height="16" rx="8" fill={`url(#qz-ear-${uid})`} stroke="#dbeafe" strokeWidth="2" />
              <circle cx="14" cy="136" r="8" fill={baseEyeColor} stroke="#e0f2fe" strokeWidth="2" />
            </g>

            {/* Right Arm */}
            <g
              style={{
                transform: `rotate(${armRotateRight}deg)`,
                transformOrigin: '158px 136px',
                transition: 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            >
              <rect x="154" y="128" width="32" height="16" rx="8" fill={`url(#qz-ear-${uid})`} stroke="#dbeafe" strokeWidth="2" />
              <circle cx="186" cy="136" r="8" fill={baseEyeColor} stroke="#e0f2fe" strokeWidth="2" />
            </g>

            {/* Hover feet */}
            <ellipse cx="78" cy="176" rx="14" ry="8" fill={palette.belly[1]} stroke="#93c5fd" strokeWidth="2" />
            <ellipse cx="122" cy="176" rx="14" ry="8" fill={palette.belly[1]} stroke="#93c5fd" strokeWidth="2" />
            <ellipse cx="78" cy="180" rx="8" ry="3" fill={baseEyeColor} filter={glowFilterAttr} />
            <ellipse cx="122" cy="180" rx="8" ry="3" fill={baseEyeColor} filter={glowFilterAttr} />

            {/* Round 3D Body */}
            <ellipse cx="100" cy="108" rx="68" ry="66" fill={`url(#qz-body-${uid})`} stroke="#ddd6fe" strokeWidth="3" />

            {/* Belly emblem */}
            <path d="M66 144 C78 164 122 164 134 144 C124 148 76 148 66 144 Z" fill={`url(#qz-belly-${uid})`} />
            <circle cx="100" cy="154" r="7" fill="#fde047" stroke="#fef9c3" strokeWidth="1.5" filter={glowFilterAttr} />

            {/* Glossy highlights */}
            <ellipse cx="74" cy="56" rx="22" ry="10" fill="#ffffff" opacity="0.32" transform="rotate(-16 74 56)" />

            {/* Visor */}
            <rect x="44" y="66" width="112" height="70" rx="32" fill={`url(#qz-visor-${uid})`} stroke={baseEyeColor} strokeWidth="3.5" />
            <path d="M58 76 Q100 68 142 76" stroke="#ffffff" strokeWidth="4" strokeLinecap="round" opacity="0.2" fill="none" />

            {/* Expressions */}
            {mood === 'idle' && (
              <g filter={glowFilterAttr}>
                <g className="animate-eye-blink">
                  <ellipse cx="77" cy="99" rx="12" ry="15" fill={eyeGlowColor} />
                  <circle cx="73" cy="93" r="4.5" fill="#ffffff" />
                  <ellipse cx="123" cy="99" rx="12" ry="15" fill={eyeGlowColor} />
                  <circle cx="119" cy="93" r="4.5" fill="#ffffff" />
                </g>
                <ellipse cx="60" cy="112" rx="6" ry="3.5" fill="#f472b6" opacity="0.48" />
                <ellipse cx="140" cy="112" rx="6" ry="3.5" fill="#f472b6" opacity="0.48" />
                <path d="M89 116 Q100 125 111 116" stroke={eyeGlowColor} strokeWidth="4.5" strokeLinecap="round" fill="none" />
              </g>
            )}

            {mood === 'thinking' && (
              <g filter={glowFilterAttr}>
                <ellipse cx="79" cy="95" rx="11" ry="13" fill={eyeGlowColor} />
                <circle cx="82" cy="91" r="4" fill="#ffffff" />
                <ellipse cx="125" cy="95" rx="11" ry="13" fill={eyeGlowColor} />
                <circle cx="128" cy="91" r="4" fill="#ffffff" />
                <path d="M90 118 L110 115" stroke="#fde047" strokeWidth="4.5" strokeLinecap="round" />
              </g>
            )}

            {(mood === 'happy' || mood === 'laugh') && (
              <g filter={glowFilterAttr}>
                <path d="M64 103 Q77 83 90 103" stroke={eyeGlowColor} strokeWidth="8" strokeLinecap="round" fill="none" />
                <path d="M110 103 Q123 83 136 103" stroke={eyeGlowColor} strokeWidth="8" strokeLinecap="round" fill="none" />
                <ellipse cx="59" cy="112" rx="7" ry="4" fill="#fb7185" opacity="0.68" />
                <ellipse cx="141" cy="112" rx="7" ry="4" fill="#fb7185" opacity="0.68" />
                {mood === 'laugh' ? (
                  <path d="M80 112 Q100 138 120 112 Z" fill="#fef08a" stroke="#f59e0b" strokeWidth="2" />
                ) : (
                  <path d="M84 114 Q100 132 116 114 Z" fill="#fef08a" />
                )}
              </g>
            )}

            {mood === 'surprised' && (
              <g filter={glowFilterAttr}>
                <circle cx="77" cy="96" r="14" fill={eyeGlowColor} />
                <circle cx="77" cy="96" r="6" fill="#0f172a" />
                <circle cx="73" cy="91" r="3.5" fill="#ffffff" />
                <circle cx="123" cy="96" r="14" fill={eyeGlowColor} />
                <circle cx="123" cy="96" r="6" fill="#0f172a" />
                <circle cx="119" cy="91" r="3.5" fill="#ffffff" />
                <ellipse cx="100" cy="119" rx="7" ry="8.5" fill="#f9a8d4" />
              </g>
            )}

            {mood === 'sad' && (
              <g>
                <path d="M65 96 Q77 107 89 96" stroke={eyeGlowColor} strokeWidth="7" strokeLinecap="round" fill="none" filter={glowFilterAttr} />
                <path d="M111 96 Q123 107 135 96" stroke={eyeGlowColor} strokeWidth="7" strokeLinecap="round" fill="none" filter={glowFilterAttr} />
                <path d="M134 108 C139 116 139 122 134 122 C129 122 129 116 134 108 Z" fill="#38bdf8" />
                <path d="M87 122 Q100 112 113 122" stroke="#93c5fd" strokeWidth="4.5" strokeLinecap="round" fill="none" />
              </g>
            )}

            {/* Outfits Layer */}
            {outfitId === 'glasses' && (
              <g stroke="#38bdf8" strokeWidth="4" fill="rgba(255,255,255,0.12)">
                <circle cx="77" cy="98" r="18" />
                <circle cx="123" cy="98" r="18" />
                <path d="M95 98 L105 98" strokeWidth="4.5" />
              </g>
            )}

            {outfitId === 'bowtie' && (
              <g transform="translate(100 144)">
                <polygon points="-22,-10 0,0 -22,10" fill="#fb7185" stroke="#ffe4e6" strokeWidth="2" />
                <polygon points="22,-10 0,0 22,10" fill="#fb7185" stroke="#ffe4e6" strokeWidth="2" />
                <circle cx="0" cy="0" r="6" fill="#e11d48" stroke="#fff" strokeWidth="1.5" />
              </g>
            )}

            {outfitId === 'headphones' && (
              <g>
                <path d="M26 92 C26 28 174 28 174 92" fill="none" stroke="#22d3ee" strokeWidth="10" strokeLinecap="round" />
                <rect x="12" y="80" width="22" height="44" rx="10" fill="#0891b2" stroke="#a5f3fc" strokeWidth="3" />
                <rect x="166" y="80" width="22" height="44" rx="10" fill="#0891b2" stroke="#a5f3fc" strokeWidth="3" />
              </g>
            )}

            {outfitId === 'wizard_hat' && (
              <g>
                <ellipse cx="100" cy="52" rx="64" ry="14" fill="#581c87" stroke="#c084fc" strokeWidth="3" />
                <path d="M56 50 L102 4 L144 50 Z" fill="#7e22ce" stroke="#e9d5ff" strokeWidth="2.5" />
                <path d="M68 42 L132 42" stroke="#fde047" strokeWidth="7" strokeLinecap="round" />
                <circle cx="100" cy="24" r="5" fill="#fde047" filter={glowFilterAttr} />
              </g>
            )}

            {(outfitId === 'crown' || outfitId === 'vip_imperial_cloak') && (
              <g filter={glowFilterAttr}>
                <path
                  d="M60 54 L66 20 L86 38 L100 10 L114 38 L134 20 L140 54 Z"
                  fill={outfitId === 'vip_imperial_cloak' ? '#fbbf24' : '#facc15'}
                  stroke={outfitId === 'vip_imperial_cloak' ? '#f3e8ff' : '#fef9c3'}
                  strokeWidth="3"
                  strokeLinejoin="round"
                />
                <circle cx="100" cy="40" r="5.5" fill={outfitId === 'vip_imperial_cloak' ? '#a855f7' : '#22d3ee'} />
                <circle cx="77" cy="44" r="3.5" fill="#f472b6" />
                <circle cx="123" cy="44" r="3.5" fill="#f472b6" />
              </g>
            )}
          </svg>
        </div>

        {!hideShadow && (
          <div
            aria-hidden="true"
            className="mx-auto mt-1 h-2.5 w-2/3 rounded-full bg-indigo-950/70 blur-[3px] animate-shadow-breathe"
          />
        )}
    </>
  );

  return (
    <div className={`relative inline-flex flex-col items-center select-none ${className}`}>
      {speech && (
        <div
          key={speech}
          className="animate-pop-in mb-2 max-w-[260px] rounded-2xl border-2 border-cyan-200/80 bg-white/95 px-3.5 py-2 text-center text-xs sm:text-sm font-bold text-indigo-950 shadow-[0_6px_0_rgba(76,29,149,0.55),0_12px_24px_rgba(8,6,34,0.45)] relative z-20"
        >
          {speech}
          <span
            aria-hidden="true"
            className="absolute -bottom-2 left-1/2 h-3.5 w-3.5 -translate-x-1/2 rotate-45 border-b-2 border-r-2 border-cyan-200/80 bg-white"
          />
        </div>
      )}

      {asDiv ? (
        <div className="relative flex flex-col items-center justify-center rounded-full">
          {innerVisual}
        </div>
      ) : (
        <button
          type="button"
          onClick={onTap}
          aria-label="کوئیزی"
          className={`relative focus:outline-none focus-visible:ring-4 focus-visible:ring-cyan-300/70 rounded-full ${
            onTap ? 'cursor-pointer active:scale-95 transition-transform' : 'cursor-default'
          }`}
        >
          {innerVisual}
        </button>
      )}
    </div>
  );
}
