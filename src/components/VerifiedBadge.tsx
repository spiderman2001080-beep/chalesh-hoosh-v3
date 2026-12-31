interface VerifiedBadgeProps {
  size?: 'xs' | 'sm' | 'md';
  showLabel?: boolean;
}

export function VerifiedBadge({ size = 'sm', showLabel = false }: VerifiedBadgeProps) {
  const iconClass =
    size === 'xs' ? 'h-3.5 w-3.5' : size === 'md' ? 'h-5 w-5' : 'h-4 w-4';

  return (
    <span
      title="مالک رسمی و تأییدشده چالش هوش"
      aria-label="تیک آبی مالک تأییدشده"
      className="inline-flex items-center gap-1 shrink-0 align-middle"
    >
      <svg
        viewBox="0 0 24 24"
        className={`${iconClass} drop-shadow-[0_1px_2px_rgba(14,165,233,0.65)]`}
        aria-hidden="true"
      >
        <path
          fill="#0ea5e9"
          stroke="#e0f2fe"
          strokeWidth="1.2"
          d="M12 2.2l2.35 1.85 2.98-.12 1.05 2.79 2.52 1.6-.82 2.87 1.15 2.75-2.3 1.9-.32 2.96-2.97.26-1.8 2.39-2.86-.89-2.86.89-1.8-2.39-2.97-.26-.32-2.96-2.3-1.9 1.15-2.75-.82-2.87 2.52-1.6 1.05-2.79 2.98.12L12 2.2z"
        />
        <path
          fill="none"
          stroke="#ffffff"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M8.5 12.2l2.4 2.4 4.8-5.1"
        />
      </svg>
      {showLabel && (
        <span className="text-[10px] sm:text-xs font-black text-sky-300 whitespace-nowrap">
          مالک بازی
        </span>
      )}
    </span>
  );
}
