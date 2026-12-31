import {
  Brain,
  Crown,
  Flame,
  Gem,
  Rocket,
  Shield,
  Sparkles,
  Star,
  Swords,
  Target,
  Trophy,
  Zap,
} from 'lucide-react';
import { getClanBannerConfig, getClanLeagueById } from '../data/clans';
import { ClanBannerId, ClanEmblemId, ClanLanguage, ClanLeague } from '../types/game';

const EMBLEM_ICONS: Record<ClanEmblemId, typeof Shield> = {
  shield: Shield,
  crown: Crown,
  flame: Flame,
  swords: Swords,
  zap: Zap,
  star: Star,
  gem: Gem,
  rocket: Rocket,
  trophy: Trophy,
  brain: Brain,
  target: Target,
  sparkles: Sparkles,
};

interface ClanEmblemProps {
  emblem: ClanEmblemId;
  banner?: ClanBannerId;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function ClanEmblem({
  emblem,
  banner = 'royal_purple',
  size = 'md',
  className = '',
}: ClanEmblemProps) {
  const Icon = EMBLEM_ICONS[emblem] || Shield;
  const bannerCfg = getClanBannerConfig(banner);
  const sizeClass =
    size === 'sm'
      ? 'h-10 w-10 rounded-xl'
      : size === 'lg'
        ? 'h-16 w-16 rounded-2xl'
        : 'h-12 w-12 rounded-2xl';
  const iconClass =
    size === 'sm' ? 'h-5 w-5' : size === 'lg' ? 'h-8 w-8' : 'h-6 w-6';

  return (
    <div
      className={`shrink-0 flex items-center justify-center bg-gradient-to-br ${bannerCfg.gradientClass} border-2 border-white/30 shadow-[inset_0_2px_0_rgba(255,255,255,0.35),0_4px_12px_rgba(0,0,0,0.35)] ${sizeClass} ${className}`}
    >
      <Icon className={`${iconClass} text-amber-200 drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)]`} />
    </div>
  );
}

interface ClanLeagueBadgeProps {
  league: ClanLeague;
  lang: ClanLanguage;
  compact?: boolean;
}

export function ClanLeagueBadge({ league, lang, compact = false }: ClanLeagueBadgeProps) {
  const cfg = getClanLeagueById(league);
  const label = lang === 'fa' ? cfg.labelFa : cfg.labelEn;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border bg-gradient-to-l ${cfg.bgClass} ${cfg.borderClass} ${cfg.glowClass} ${cfg.colorClass} font-black ${
        compact ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-xs'
      }`}
    >
      <Trophy className={compact ? 'h-2.5 w-2.5' : 'h-3.5 w-3.5'} />
      <span>{label}</span>
    </span>
  );
}
