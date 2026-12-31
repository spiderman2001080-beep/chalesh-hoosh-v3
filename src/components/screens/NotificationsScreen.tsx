import { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  Bell,
  CheckCheck,
  RefreshCw,
  Swords,
  Trophy,
  UserPlus,
} from 'lucide-react';
import { fetchNotifications, markNotificationRead } from '../../lib/platform';
import { AppNotification } from '../../types/game';
import { toFa } from '../../utils/persian';
import { useI18n } from '../../i18n/I18nContext';

interface NotificationsScreenProps {
  currentUid: string | null;
  onBack: () => void;
  onOpenAuth: () => void;
  onJoinRoomCode: (code: string) => void;
  onOpenFriends: () => void;
  onUnreadChange: (count: number) => void;
}

export function NotificationsScreen({
  currentUid,
  onBack,
  onOpenAuth,
  onJoinRoomCode,
  onOpenFriends,
  onUnreadChange,
}: NotificationsScreenProps) {
  const { ui } = useI18n();
  const [items, setItems] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!currentUid) return;
    setLoading(true);
    try {
      const data = await fetchNotifications();
      setItems(data.notifications);
      onUnreadChange(data.unreadCount);
    } finally {
      setLoading(false);
    }
  }, [currentUid, onUnreadChange]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleMarkAll = async () => {
    await markNotificationRead('all');
    setItems((prev) => prev.map((n) => ({ ...n, read: true })));
    onUnreadChange(0);
  };

  const handleMarkOne = async (n: AppNotification) => {
    if (!n.read) {
      await markNotificationRead(n.id);
      setItems((prev) => {
        const next = prev.map((x) => (x.id === n.id ? { ...x, read: true } : x));
        onUnreadChange(next.filter((x) => !x.read).length);
        return next;
      });
    }
    if (n.type === 'match_invite' && n.roomCode) {
      onJoinRoomCode(n.roomCode);
    } else if (n.type === 'friend_request') {
      onOpenFriends();
    }
  };

  return (
    <div className="animate-screen-enter mx-auto flex min-h-dvh w-full max-w-xl flex-col px-4 py-4 pb-24">
      <header className="mb-4 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          aria-label={ui.back}
          className="btn-3d btn-3d-purple flex h-11 w-11 items-center justify-center rounded-2xl"
        >
          <ArrowRight className="h-5 w-5" />
        </button>
        <div className="flex items-center gap-2 text-lg font-black text-white">
          <Bell className="h-5 w-5 text-amber-300" />
          <span>اعلان‌ها</span>
        </div>
        <button
          type="button"
          onClick={load}
          aria-label={ui.refresh}
          className="btn-3d btn-3d-purple flex h-11 w-11 items-center justify-center rounded-2xl"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </header>

      {!currentUid ? (
        <div className="glass-stage rounded-3xl p-6 text-center">
          <Bell className="mx-auto mb-3 h-12 w-12 text-amber-300" />
          <h2 className="text-lg font-black text-white mb-1">{ui.notificationsTitle}</h2>
          <p className="text-xs text-violet-200 mb-4 leading-relaxed">
            برای دریافت دعوت‌نامه مسابقات، درخواست‌های دوستی، وضعیت بررسی سؤالات و جوایز فصل وارد حساب شوی.
          </p>
          <button
            type="button"
            onClick={onOpenAuth}
            className="btn-3d btn-3d-gold w-full rounded-2xl py-3 text-sm font-black"
          >
            ورود یا ثبت‌نام
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {items.some((i) => !i.read) && (
            <button
              type="button"
              onClick={handleMarkAll}
              className="btn-3d btn-3d-cyan inline-flex items-center justify-center gap-1.5 rounded-2xl py-2.5 text-xs font-black"
            >
              <CheckCheck className="h-4 w-4" />
              <span>علامت‌گذاری همه به عنوان خوانده‌شده ({toFa(items.filter((i) => !i.read).length)})</span>
            </button>
          )}

          {items.length === 0 ? (
            <div className="glass-stage rounded-3xl p-6 text-center text-xs font-bold text-violet-200/80">
              اعلان جدیدی نداری!
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {items.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => handleMarkOne(n)}
                  className={`rounded-2xl border p-3.5 text-right transition-all ${
                    n.read
                      ? 'border-white/15 bg-indigo-950/55 text-violet-100/80'
                      : 'border-amber-300/60 bg-indigo-950/85 text-white shadow-[0_0_18px_rgba(251,191,36,0.2)]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <div className="flex items-center gap-1.5 text-sm font-black">
                      {n.type === 'match_invite' ? (
                        <Swords className="h-4 w-4 text-amber-300" />
                      ) : n.type === 'friend_request' ? (
                        <UserPlus className="h-4 w-4 text-cyan-300" />
                      ) : n.type === 'season_reward' ? (
                        <Trophy className="h-4 w-4 text-yellow-300" />
                      ) : (
                        <Bell className="h-4 w-4 text-violet-300" />
                      )}
                      <span>{n.title}</span>
                    </div>
                    {!n.read && <span className="h-2.5 w-2.5 rounded-full bg-amber-300 shrink-0 mt-1" />}
                  </div>
                  <p className="text-xs leading-relaxed text-violet-100/90">{n.message}</p>
                  {n.roomCode && (
                    <div className="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-amber-400/20 border border-amber-300/50 px-2.5 py-1 text-[11px] font-black text-amber-200">
                      <Swords className="h-3.5 w-3.5" />
                      <span>ورود به اتاق {n.roomCode}</span>
                    </div>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
