import { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  RefreshCw,
  Swords,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  fetchFriendsList,
  removeFriend,
  respondFriendRequest,
  sendFriendRequest,
  sendMatchInviteNotification,
} from '../../lib/platform';
import { FriendEntry } from '../../types/game';
import { toFa } from '../../utils/persian';
import { useI18n } from '../../i18n/I18nContext';

interface FriendsScreenProps {
  currentUid: string | null;
  playerName: string;
  onBack: () => void;
  onOpenAuth: () => void;
  onOpenDuelInvite: (roomCode: string) => void;
}

export function FriendsScreen({
  currentUid,
  playerName,
  onBack,
  onOpenAuth,
  onOpenDuelInvite,
}: FriendsScreenProps) {
  const { ui } = useI18n();
  const [friends, setFriends] = useState<FriendEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [targetUid, setTargetUid] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [copiedId, setCopiedId] = useState(false);
  const [busyUid, setBusyUid] = useState<string | null>(null);

  const loadFriends = useCallback(async () => {
    if (!currentUid) return;
    setLoading(true);
    try {
      const list = await fetchFriendsList();
      setFriends(list);
    } finally {
      setLoading(false);
    }
  }, [currentUid]);

  useEffect(() => {
    void loadFriends();
  }, [loadFriends]);

  const handleCopyMyId = async () => {
    if (!currentUid) return;
    try {
      await navigator.clipboard.writeText(currentUid);
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleAddFriend = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = targetUid.trim();
    if (!trimmed) return;
    setFeedback(null);
    setBusyUid('add');
    try {
      await sendFriendRequest(trimmed, playerName);
      setTargetUid('');
      setFeedback({ type: 'ok', text: 'درخواست دوستی ارسال شد!' });
      await loadFriends();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'ارسال درخواست انجام نشد.',
      });
    } finally {
      setBusyUid(null);
    }
  };

  const handleRespond = async (uid: string, accept: boolean) => {
    setBusyUid(uid);
    setFeedback(null);
    try {
      await respondFriendRequest(uid, accept, playerName);
      setFeedback({ type: 'ok', text: accept ? 'دوست جدید اضافه شد!' : 'درخواست رد شد.' });
      await loadFriends();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'خطا در عملیات.' });
    } finally {
      setBusyUid(null);
    }
  };

  const handleRemove = async (uid: string) => {
    setBusyUid(uid);
    setFeedback(null);
    try {
      await removeFriend(uid);
      await loadFriends();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'خطا در حذف دوست.' });
    } finally {
      setBusyUid(null);
    }
  };

  const handleInviteDuel = async (friend: FriendEntry) => {
    setBusyUid(`inv-${friend.userId}`);
    setFeedback(null);
    try {
      const code = Math.random().toString(36).slice(2, 7).toUpperCase();
      await sendMatchInviteNotification(friend.userId, code, playerName);
      setFeedback({ type: 'ok', text: `دعوت‌نامه مسابقه با کد ${code} ارسال شد!` });
      onOpenDuelInvite(code);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'ارسال دعوت‌نامه انجام نشد.',
      });
    } finally {
      setBusyUid(null);
    }
  };

  const accepted = friends.filter((f) => f.status === 'accepted');
  const incoming = friends.filter((f) => f.status === 'pending_incoming');
  const outgoing = friends.filter((f) => f.status === 'pending_outgoing');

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
          <Users className="h-5 w-5 text-cyan-300" />
          <span>دوستان و دعوت</span>
        </div>
        <button
          type="button"
          onClick={loadFriends}
          aria-label={ui.refresh}
          className="btn-3d btn-3d-purple flex h-11 w-11 items-center justify-center rounded-2xl"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </header>

      {!currentUid ? (
        <div className="glass-stage rounded-3xl p-6 text-center">
          <Users className="mx-auto mb-3 h-12 w-12 text-cyan-300" />
          <h2 className="text-lg font-black text-white mb-1">{ui.loginRequired}</h2>
          <p className="text-xs text-violet-200 mb-4 leading-relaxed">
            برای افزودن دوستان، دیدن درخواست‌ها و ارسال دعوت‌نامه مستقیم مسابقه لازم است وارد حساب کاربری شوی.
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
          {/* My UID Share Box */}
          <section className="glass-stage rounded-3xl p-3.5">
            <div className="text-xs font-black text-cyan-200 mb-1.5">شناسه اختصاصی شما (برای دوستی)</div>
            <div className="flex items-center gap-2">
              <div className="flex-1 truncate rounded-xl border border-white/15 bg-indigo-950/75 px-3 py-2 text-[11px] font-mono text-white/90 select-all">
                {currentUid}
              </div>
              <button
                type="button"
                onClick={handleCopyMyId}
                className="btn-3d btn-3d-cyan inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-black"
              >
                {copiedId ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                <span>{copiedId ? 'کپی شد' : 'کپی'}</span>
              </button>
            </div>
          </section>

          {/* Add friend form */}
          <form onSubmit={handleAddFriend} className="glass-stage rounded-3xl p-3.5">
            <div className="text-xs font-black text-amber-200 mb-2">افزودن دوست جدید</div>
            <div className="flex gap-2">
              <input
                type="text"
                value={targetUid}
                onChange={(e) => setTargetUid(e.target.value)}
                placeholder="شناسه کاربری (UID) دوست..."
                className="flex-1 rounded-xl border border-violet-300/35 bg-indigo-950/80 px-3 py-2 text-xs text-white placeholder:text-violet-300/50 focus:border-cyan-300 focus:outline-none"
              />
              <button
                type="submit"
                disabled={busyUid === 'add' || !targetUid.trim()}
                className="btn-3d btn-3d-green inline-flex items-center gap-1 rounded-xl px-3.5 py-2 text-xs font-black disabled:opacity-50"
              >
                <UserPlus className="h-4 w-4" />
                <span>افزودن</span>
              </button>
            </div>
            {feedback && (
              <div
                className={`mt-2 rounded-xl px-3 py-2 text-xs font-bold ${
                  feedback.type === 'ok'
                    ? 'bg-emerald-950/80 border border-emerald-300/45 text-emerald-200'
                    : 'bg-rose-950/80 border border-rose-300/45 text-rose-200'
                }`}
              >
                {feedback.text}
              </div>
            )}
          </form>

          {/* Incoming requests */}
          {incoming.length > 0 && (
            <section className="glass-stage rounded-3xl p-3.5">
              <div className="text-xs font-black text-amber-300 mb-2">
                درخواست‌های دریافتی ({toFa(incoming.length)})
              </div>
              <div className="flex flex-col gap-2">
                {incoming.map((f) => (
                  <div
                    key={f.userId}
                    className="flex items-center justify-between gap-2 rounded-2xl bg-indigo-950/70 border border-amber-300/30 px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-black text-white">{f.playerName}</div>
                      <div className="truncate text-[10px] font-mono text-violet-200/70">{f.userId}</div>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        disabled={busyUid === f.userId}
                        onClick={() => handleRespond(f.userId, true)}
                        className="btn-3d btn-3d-green flex h-9 w-9 items-center justify-center rounded-xl"
                        aria-label={ui.accept}
                      >
                        <Check className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        disabled={busyUid === f.userId}
                        onClick={() => handleRespond(f.userId, false)}
                        className="btn-3d btn-3d-red flex h-9 w-9 items-center justify-center rounded-xl"
                        aria-label="رد"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Accepted friends */}
          <section className="glass-stage rounded-3xl p-3.5">
            <div className="text-xs font-black text-cyan-200 mb-2">
              دوستان من ({toFa(accepted.length)})
            </div>
            {accepted.length === 0 ? (
              <div className="rounded-2xl bg-indigo-950/50 p-4 text-center text-xs text-violet-200/80">
                هنوز دوستی اضافه نکردی. شناسه خودت را برای دوستان بفرست یا شناسه آن‌ها را وارد کن.
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {accepted.map((f) => (
                  <div
                    key={f.userId}
                    className="flex items-center justify-between gap-2 rounded-2xl bg-indigo-950/70 border border-cyan-300/25 px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-black text-white">{f.playerName}</div>
                      <div className="truncate text-[10px] font-mono text-violet-200/70">{f.userId}</div>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        disabled={busyUid === `inv-${f.userId}`}
                        onClick={() => handleInviteDuel(f)}
                        className="btn-3d btn-3d-gold inline-flex items-center gap-1 rounded-xl px-2.5 py-2 text-[11px] font-black"
                      >
                        <Swords className="h-3.5 w-3.5" />
                        <span>دعوت</span>
                      </button>
                      <button
                        type="button"
                        disabled={busyUid === f.userId}
                        onClick={() => handleRemove(f.userId)}
                        className="btn-3d btn-3d-red flex h-9 w-9 items-center justify-center rounded-xl"
                        aria-label="حذف دوست"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Outgoing */}
          {outgoing.length > 0 && (
            <section className="glass-stage rounded-3xl p-3.5">
              <div className="text-xs font-black text-violet-200 mb-2">
                در انتظار پاسخ ({toFa(outgoing.length)})
              </div>
              <div className="flex flex-col gap-1.5">
                {outgoing.map((f) => (
                  <div
                    key={f.userId}
                    className="flex items-center justify-between rounded-xl bg-indigo-950/55 px-3 py-2 text-xs text-violet-100"
                  >
                    <span className="truncate font-bold">{f.playerName || f.userId}</span>
                    <button
                      type="button"
                      onClick={() => handleRemove(f.userId)}
                      className="text-[11px] font-black text-rose-300"
                    >
                      لغو
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
