import { useState } from 'react';
import { VazhehChapterTheme } from '../../types/vazheh';

const PARTICLE_SEEDS = [
  { left: '8%', top: '14%', size: 7, delay: '0s', dur: '7.5s' },
  { left: '22%', top: '64%', size: 5, delay: '1.1s', dur: '8.8s' },
  { left: '36%', top: '28%', size: 6, delay: '2.3s', dur: '6.9s' },
  { left: '51%', top: '76%', size: 8, delay: '0.6s', dur: '9.4s' },
  { left: '65%', top: '19%', size: 5, delay: '1.8s', dur: '7.8s' },
  { left: '78%', top: '52%', size: 7, delay: '2.9s', dur: '8.2s' },
  { left: '91%', top: '34%', size: 6, delay: '0.4s', dur: '9.1s' },
  { left: '14%', top: '82%', size: 5, delay: '3.2s', dur: '7.4s' },
  { left: '44%', top: '48%', size: 4, delay: '1.4s', dur: '6.5s' },
  { left: '72%', top: '84%', size: 6, delay: '2.1s', dur: '8.6s' },
  { left: '29%', top: '8%', size: 5, delay: '0.9s', dur: '7.9s' },
  { left: '85%', top: '12%', size: 4, delay: '2.6s', dur: '6.8s' },
];

function RoyalPalaceSvg() {
  return (
    <svg
      viewBox="0 0 390 844"
      preserveAspectRatio="xMidYMid slice"
      className="h-full w-full"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="palaceSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1b061d" />
          <stop offset="45%" stopColor="#4c1434" />
          <stop offset="78%" stopColor="#7a2638" />
          <stop offset="100%" stopColor="#26091b" />
        </linearGradient>
        <linearGradient id="palaceGold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="50%" stopColor="#eab308" />
          <stop offset="100%" stopColor="#854d0e" />
        </linearGradient>
        <radialGradient id="palaceGlow" cx="50%" cy="28%" r="55%">
          <stop offset="0%" stopColor="rgba(253,224,71,0.34)" />
          <stop offset="65%" stopColor="rgba(234,179,8,0.08)" />
          <stop offset="100%" stopColor="rgba(0,0,0,0)" />
        </radialGradient>
        <linearGradient id="velvetCarpet" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#9f1239" />
          <stop offset="100%" stopColor="#4c0519" />
        </linearGradient>
      </defs>

      <rect width="390" height="844" fill="url(#palaceSky)" />
      <rect width="390" height="844" fill="url(#palaceGlow)" />

      {/* Ornate arched vault background */}
      <path d="M-20 844 V260 Q195 -40 410 260 V844 Z" fill="rgba(42,10,30,0.65)" />
      <path d="M26 844 V295 Q195 40 364 295 V844" stroke="url(#palaceGold)" strokeWidth="4" fill="none" opacity="0.55" />
      <path d="M56 844 V320 Q195 95 334 320 V844" stroke="url(#palaceGold)" strokeWidth="1.6" fill="none" opacity="0.38" />

      {/* Distant royal domes */}
      <path d="M120 470 Q195 340 270 470 Z" fill="#5b1838" stroke="url(#palaceGold)" strokeWidth="2" opacity="0.85" />
      <circle cx="195" cy="396" r="6" fill="#fde047" />
      <line x1="195" y1="365" x2="195" y2="395" stroke="#fde047" strokeWidth="2.5" />

      {/* Side marble pillars with golden capitals */}
      <rect x="0" y="210" width="46" height="634" fill="#320d26" />
      <rect x="40" y="210" width="7" height="634" fill="url(#palaceGold)" opacity="0.7" />
      <rect x="344" y="210" width="46" height="634" fill="#320d26" />
      <rect x="343" y="210" width="7" height="634" fill="url(#palaceGold)" opacity="0.7" />

      {/* Hanging royal chandelier */}
      <line x1="195" y1="0" x2="195" y2="112" stroke="url(#palaceGold)" strokeWidth="3" />
      <ellipse cx="195" cy="128" rx="52" ry="12" fill="none" stroke="url(#palaceGold)" strokeWidth="2.5" />
      <path d="M148 128 Q195 170 242 128" stroke="url(#palaceGold)" strokeWidth="1.8" fill="none" opacity="0.8" />
      <circle cx="155" cy="122" r="4" fill="#fef08a" />
      <circle cx="175" cy="133" r="4.5" fill="#fef08a" />
      <circle cx="195" cy="138" r="6" fill="#fde047" />
      <circle cx="215" cy="133" r="4.5" fill="#fef08a" />
      <circle cx="235" cy="122" r="4" fill="#fef08a" />
      <circle cx="195" cy="158" r="4" fill="#f43f5e" />

      {/* Stained glass rose window */}
      <circle cx="195" cy="252" r="44" fill="rgba(253,224,71,0.12)" stroke="url(#palaceGold)" strokeWidth="2.2" />
      <circle cx="195" cy="252" r="24" fill="rgba(244,63,94,0.22)" stroke="#fde047" strokeWidth="1.4" />

      {/* Floor and royal velvet carpet */}
      <polygon points="0,565 390,565 390,844 0,844" fill="#23081a" />
      <polygon points="122,565 268,565 348,844 42,844" fill="url(#velvetCarpet)" opacity="0.88" />
      <line x1="126" y1="565" x2="54" y2="844" stroke="url(#palaceGold)" strokeWidth="2.5" opacity="0.8" />
      <line x1="264" y1="565" x2="336" y2="844" stroke="url(#palaceGold)" strokeWidth="2.5" opacity="0.8" />

      {/* Floating jewel silhouettes */}
      <polygon points="86,330 94,344 86,358 78,344" fill="#f43f5e" opacity="0.55" />
      <polygon points="304,350 311,362 304,374 297,362" fill="#38bdf8" opacity="0.5" />
    </svg>
  );
}

function OceanRealmSvg() {
  return (
    <svg
      viewBox="0 0 390 844"
      preserveAspectRatio="xMidYMid slice"
      className="h-full w-full"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="oceanDepth" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0ea5b7" />
          <stop offset="32%" stopColor="#0369a1" />
          <stop offset="72%" stopColor="#063452" />
          <stop offset="100%" stopColor="#021929" />
        </linearGradient>
        <linearGradient id="sunRay" x1="0.5" y1="0" x2="0.5" y2="1">
          <stop offset="0%" stopColor="rgba(165,243,252,0.42)" />
          <stop offset="100%" stopColor="rgba(165,243,252,0)" />
        </linearGradient>
        <linearGradient id="coralWarm" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fb7185" />
          <stop offset="100%" stopColor="#9f1239" />
        </linearGradient>
        <linearGradient id="coralGold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fdba74" />
          <stop offset="100%" stopColor="#c2410c" />
        </linearGradient>
      </defs>

      <rect width="390" height="844" fill="url(#oceanDepth)" />

      {/* Sunlit caustic shafts from surface */}
      <polygon points="55,0 135,0 220,560 95,560" fill="url(#sunRay)" opacity="0.55" />
      <polygon points="185,0 270,0 330,620 185,620" fill="url(#sunRay)" opacity="0.4" />
      <polygon points="300,0 375,0 390,480 285,480" fill="url(#sunRay)" opacity="0.32" />

      {/* Water surface shimmer */}
      <path d="M0 34 Q48 16 96 34 T192 34 T288 34 T390 34 L390 0 L0 0 Z" fill="rgba(207,250,254,0.28)" />

      {/* Swimming fish silhouettes */}
      <g fill="rgba(165,243,252,0.45)">
        <path d="M90 210 Q112 196 132 210 Q112 224 90 210 L76 200 L78 220 Z" />
        <path d="M275 162 Q292 152 308 162 Q292 172 275 162 L320 154 L318 170 Z" />
        <path d="M250 320 Q276 304 302 320 Q276 336 250 320 L318 308 L316 332 Z" opacity="0.65" />
        <path d="M62 390 Q80 380 96 390 Q80 400 62 390 L48 382 L50 398 Z" opacity="0.55" />
      </g>

      {/* Distant underwater reef ridges */}
      <path d="M0 645 Q80 585 160 635 T320 615 L390 640 V844 H0 Z" fill="#062f48" opacity="0.9" />
      <path d="M0 705 Q100 650 210 695 T390 675 V844 H0 Z" fill="#032136" />

      {/* Kelp fronds */}
      <path d="M44 844 Q28 760 52 690 Q70 635 48 585" stroke="#0d9488" strokeWidth="9" strokeLinecap="round" fill="none" opacity="0.65" />
      <path d="M74 844 Q92 775 70 720 Q56 675 76 635" stroke="#14b8a6" strokeWidth="7" strokeLinecap="round" fill="none" opacity="0.5" />
      <path d="M340 844 Q358 765 332 695 Q316 645 342 595" stroke="#0d9488" strokeWidth="10" strokeLinecap="round" fill="none" opacity="0.65" />

      {/* Coral branches left */}
      <path d="M10 844 L22 760 L8 725 M22 760 L44 732 M22 760 L34 705" stroke="url(#coralWarm)" strokeWidth="12" strokeLinecap="round" fill="none" opacity="0.88" />
      {/* Coral branches right */}
      <path d="M368 844 L352 758 L374 718 M352 758 L322 730 M352 758 L338 692" stroke="url(#coralGold)" strokeWidth="11" strokeLinecap="round" fill="none" opacity="0.85" />

      {/* Giant pearl shell resting on ocean bed */}
      <path d="M150 792 Q195 734 240 792 Z" fill="rgba(254,205,211,0.52)" stroke="#fbcfe8" strokeWidth="2" />
      <circle cx="195" cy="784" r="11" fill="#f0f9ff" />
      <circle cx="192" cy="781" r="3.5" fill="#ffffff" />
    </svg>
  );
}

export function VazhehChapterBackdrop({
  theme,
  className = '',
  showParticles = true,
}: {
  theme: VazhehChapterTheme;
  className?: string;
  showParticles?: boolean;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  const renderParticle = (idx: number, seed: (typeof PARTICLE_SEEDS)[number]) => {
    const baseStyle: React.CSSProperties = {
      left: seed.left,
      top: seed.top,
      animationDelay: seed.delay,
      animationDuration: seed.dur,
    };

    switch (theme.particleKind) {
      case 'snow':
        return (
          <span
            key={idx}
            className="vz-particle vz-particle-fall absolute rounded-full bg-white/85"
            style={{ ...baseStyle, width: seed.size, height: seed.size }}
          />
        );
      case 'bubbles':
        return (
          <span
            key={idx}
            className="vz-particle vz-particle-rise absolute rounded-full border border-cyan-100/70 bg-cyan-200/15"
            style={{ ...baseStyle, width: seed.size + 3, height: seed.size + 3 }}
          />
        );
      case 'embers':
        return (
          <span
            key={idx}
            className="vz-particle vz-particle-rise absolute rounded-full bg-amber-300/90"
            style={{
              ...baseStyle,
              width: seed.size,
              height: seed.size,
              boxShadow: '0 0 8px rgba(251,146,60,0.85)',
            }}
          />
        );
      case 'fireflies':
        return (
          <span
            key={idx}
            className="vz-particle vz-particle-float absolute rounded-full bg-emerald-200/90"
            style={{
              ...baseStyle,
              width: seed.size,
              height: seed.size,
              boxShadow: '0 0 10px rgba(110,231,183,0.9)',
            }}
          />
        );
      case 'petals':
        return (
          <span
            key={idx}
            className="vz-particle vz-particle-fall absolute rounded-[60%_40%_60%_40%] bg-amber-200/75"
            style={{ ...baseStyle, width: seed.size + 2, height: seed.size }}
          />
        );
      case 'stars':
        return (
          <span
            key={idx}
            className="vz-particle vz-particle-twinkle absolute rounded-full bg-violet-100"
            style={{
              ...baseStyle,
              width: seed.size - 1,
              height: seed.size - 1,
              boxShadow: '0 0 6px rgba(196,181,253,0.9)',
            }}
          />
        );
      case 'gold':
        return (
          <span
            key={idx}
            className="vz-particle vz-particle-twinkle absolute rotate-45 bg-yellow-200/85"
            style={{
              ...baseStyle,
              width: seed.size,
              height: seed.size,
              boxShadow: '0 0 8px rgba(253,224,71,0.85)',
            }}
          />
        );
      case 'dust':
      default:
        return (
          <span
            key={idx}
            className="vz-particle vz-particle-float absolute rounded-full bg-amber-100/65"
            style={{ ...baseStyle, width: seed.size - 1, height: seed.size - 1 }}
          />
        );
    }
  };

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 z-0 overflow-hidden ${className}`}
      style={{ background: theme.fallbackGradient }}
    >
      {theme.bgImage && !imgFailed ? (
        <img
          src={theme.bgImage}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : theme.id === 'palace' ? (
        <RoyalPalaceSvg />
      ) : theme.id === 'ocean' ? (
        <OceanRealmSvg />
      ) : null}

      {/* Measured contrast scrim so tiles, wheel & Persian typography remain crisp */}
      <div className="absolute inset-0" style={{ background: theme.scrimOverlay }} />

      {/* Lightweight compositor-only world particles */}
      {showParticles && (
        <div className="absolute inset-0 overflow-hidden">
          {PARTICLE_SEEDS.map((s, idx) => renderParticle(idx, s))}
        </div>
      )}
    </div>
  );
}
