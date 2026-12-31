export function VazhehIcon({ className = 'h-10 w-10' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id="vzIconBg" x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
          <stop stopColor="#2dd4bf" />
          <stop offset="0.52" stopColor="#0f766e" />
          <stop offset="1" stopColor="#1e1b4b" />
        </linearGradient>
        <linearGradient id="vzGold" x1="16" y1="12" x2="48" y2="52" gradientUnits="userSpaceOnUse">
          <stop stopColor="#fef08a" />
          <stop offset="0.55" stopColor="#f59e0b" />
          <stop offset="1" stopColor="#b45309" />
        </linearGradient>
      </defs>
      <rect x="4" y="4" width="56" height="56" rx="18" fill="url(#vzIconBg)" />
      <rect x="4" y="4" width="56" height="56" rx="18" stroke="url(#vzGold)" strokeWidth="2.6" />
      <circle cx="32" cy="32" r="17" stroke="rgba(254,240,138,0.45)" strokeWidth="2" strokeDasharray="4 3" />
      {/* Connecting swipe path between letter orbs */}
      <path
        d="M21 24 L43 22 L32 45 L21 24"
        stroke="url(#vzGold)"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.9"
      />
      {/* 3 letter orbs forming a word wheel */}
      <circle cx="21" cy="24" r="6.8" fill="#fef3c7" stroke="#d97706" strokeWidth="1.8" />
      <circle cx="43" cy="22" r="6.8" fill="#fef3c7" stroke="#d97706" strokeWidth="1.8" />
      <circle cx="32" cy="45" r="7.2" fill="url(#vzGold)" stroke="#fffbeb" strokeWidth="1.8" />
      {/* Minimal Persian calligraphy strokes inside orbs (و - ا - ژ motif) */}
      <text x="21" y="27.5" textAnchor="middle" fill="#0f766e" fontSize="9.5" fontWeight="900">
        و
      </text>
      <text x="43" y="25.5" textAnchor="middle" fill="#0f766e" fontSize="9.5" fontWeight="900">
        ا
      </text>
      <text x="32" y="48.5" textAnchor="middle" fill="#451a03" fontSize="10" fontWeight="900">
        ژ
      </text>
    </svg>
  );
}
