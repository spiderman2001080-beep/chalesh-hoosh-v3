import { Crown, ShieldCheck } from 'lucide-react';

interface BadgeProps {
  size?: 'xs' | 'sm' | 'md';
  compact?: boolean;
}

export function VipBadge({ size = 'sm', compact = false }: BadgeProps) {
  const cls =
    size === 'xs'
      ? 'px-1.5 py-0.5 text-[9px] gap-0.5'
      : size === 'md'
        ? 'px-2.5 py-1 text-xs gap-1'
        : 'px-2 py-0.5 text-[10px] gap-1';
  const iconCls = size === 'xs' ? 'h-2.5 w-2.5' : size === 'md' ? 'h-3.5 w-3.5' : 'h-3 w-3';

  return (
    <span
      title="عضو ویژه VIP چالش هوش"
      aria-label="نشان VIP"
      className={`inline-flex items-center shrink-0 align-middle rounded-full border border-amber-300/90 bg-gradient-to-l from-amber-500 via-yellow-400 to-amber-500 text-neutral-950 font-black shadow-[0_0_12px_rgba(251,191,36,0.65)] ${cls}`}
    >
      <Crown className={iconCls} strokeWidth={2.5} />
      {!compact && <span className="tracking-wide leading-none">VIP</span>}
    </span>
  );
}

export function OwnerBadge({ size = 'sm' }: BadgeProps) {
  const cls =
    size === 'xs'
      ? 'px-1.5 py-0.5 text-[9px] gap-0.5'
      : size === 'md'
        ? 'px-2.5 py-1 text-xs gap-1'
        : 'px-2 py-0.5 text-[10px] gap-1';
  const iconCls = size === 'xs' ? 'h-2.5 w-2.5' : size === 'md' ? 'h-3.5 w-3.5' : 'h-3 w-3';

  return (
    <span
      title="مالک اصلی و تأییدشده بازی چالش هوش"
      aria-label="نشان اختصاصی مالک"
      className={`inline-flex items-center shrink-0 align-middle rounded-full border border-amber-300/90 bg-gradient-to-l from-neutral-950 via-purple-900 to-neutral-950 text-amber-300 font-black shadow-[0_0_14px_rgba(168,85,247,0.65)] ${cls}`}
    >
      <ShieldCheck className={iconCls} strokeWidth={2.5} />
      <span className="leading-none">مالک</span>
    </span>
  );
}
