import { Gift, Home, ShoppingBag, Swords, Trophy, User } from 'lucide-react';
import { getUiStrings } from '../i18n';
import { AppLanguage, Screen } from '../types/game';
import { soundEngine } from '../utils/audio';

interface BottomNavProps {
  active: Screen;
  hasClaimableReward?: boolean;
  language?: AppLanguage;
  navBgClass?: string;
  onNavigate: (screen: Screen) => void;
}

export function BottomNav({
  active,
  hasClaimableReward = false,
  language = 'fa',
  onNavigate,
}: BottomNavProps) {
  const ui = getUiStrings(language);
  const NAV_ITEMS: { id: Screen; label: string; Icon: typeof Home }[] = [
    { id: 'home', label: ui.navHome, Icon: Home },
    { id: 'modes', label: ui.navModes, Icon: Swords },
    { id: 'shop', label: ui.navShop, Icon: ShoppingBag },
    { id: 'missions', label: ui.navRewards, Icon: Gift },
    { id: 'leaderboard', label: ui.navRanks, Icon: Trophy },
    { id: 'profile', label: ui.navProfile, Icon: User },
  ];

  return (
    <nav
      aria-label="منوی اصلی"
      className="themed-bottom-nav fixed bottom-0 inset-x-0 z-40 border-t-2 px-2 py-1.5 pb-[max(0.45rem,env(safe-area-inset-bottom))] transition-all duration-200"
    >
      <div className="mx-auto grid max-w-lg grid-cols-6 gap-1">
        {NAV_ITEMS.map(({ id, label, Icon }) => {
          const isActive = active === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onNavigate(id);
              }}
              className={`relative flex min-h-[50px] flex-col items-center justify-center rounded-2xl px-1 py-1 text-[10px] sm:text-xs font-extrabold transition-all ${
                isActive ? 'btn-3d-cyan shadow-sm' : 'opacity-80 hover:opacity-100'
              }`}
              style={isActive ? undefined : { color: 'var(--t-bottom-nav-text)' }}
            >
              <Icon className="h-5 w-5 mb-0.5" strokeWidth={isActive ? 2.6 : 2.1} />
              <span className="truncate">{label}</span>
              {id === 'missions' && hasClaimableReward && !isActive && (
                <span
                  className="absolute top-1 left-2 h-2.5 w-2.5 rounded-full ring-2"
                  style={{
                    backgroundColor: 'var(--t-accent)',
                    borderColor: 'var(--t-bottom-nav)',
                  }}
                />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
