import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '../../i18n/I18nContext';
import type { User } from 'firebase/auth';
import {
  ArrowLeft,
  ArrowRight,
  Ban,
  Check,
  Copy,
  Crown,
  Flag,
  Globe,
  Link2,
  LogIn,
  LogOut,
  MessageSquare,
  RefreshCw,
  Search,
  Send,
  Settings,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Swords,
  Trash2,
  Trophy,
  UserMinus,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  CLAN_BANNERS,
  CLAN_EMBLEMS,
  CLAN_I18N,
  CLAN_LEAGUES,
  getClanBannerConfig,
  getClanLevelInfo,
} from '../../data/clans';
import {
  acceptClanWar,
  banClanMember,
  createClan,
  createClanWar,
  deleteClanChatMessage,
  fetchClanLeaderboard,
  fetchClanReports,
  fetchClansList,
  fetchClanWars,
  fetchMyClan,
  joinClanById,
  joinClanByInviteCode,
  kickClanMember,
  leaveClan,
  reportClanChatMessage,
  resolveClanReport,
  reviewClanJoinRequest,
  sendClanChatMessageRest,
  subscribeClanChatMessages,
  transferClanLeadership,
  unbanClanUser,
  updateClanMemberRole,
  updateClanSettings,
} from '../../lib/clans';
import {
  ClanBannerId,
  ClanChatMessage,
  ClanChatReport,
  ClanDetail,
  ClanEmblemId,
  ClanJoinMode,
  ClanLanguage,
  ClanLeague,
  ClanSummary,
  ClanWar,
  PlayerProgress,
} from '../../types/game';
import { soundEngine } from '../../utils/audio';
import { formatFaNumber, toFa } from '../../utils/persian';
import { ClanEmblem, ClanLeagueBadge } from '../ClanEmblem';
import { VerifiedBadge } from '../VerifiedBadge';
import { OwnerBadge, VipBadge } from '../VipBadge';

interface ClansScreenProps {
  user: User | null;
  playerName: string;
  progress: PlayerProgress;
  isOwnerVerified?: boolean;
  isVipActive?: boolean;
  initialInviteCode?: string;
  initialTab?: 'rankings' | 'browse' | 'invite';
  onClearInitialInvite?: () => void;
  onOpenAuth: () => void;
  onBack: () => void;
}

type OutClanTab = 'browse' | 'create' | 'invite' | 'rankings' | 'wars';
type InClanTab = 'members' | 'requests' | 'chat' | 'wars' | 'rankings' | 'settings';

interface ConfirmDialogState {
  title: string;
  detail?: string;
  danger?: boolean;
  onConfirm: () => Promise<void>;
}

const MUTED_USERS_KEY = 'chalesh_hoosh_clan_muted_users';

function loadMutedUsers(): string[] {
  try {
    const raw = localStorage.getItem(MUTED_USERS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function ClansScreen({
  user,
  playerName,
  progress,
  isOwnerVerified = false,
  isVipActive = false,
  initialInviteCode = '',
  initialTab,
  onClearInitialInvite,
  onOpenAuth,
  onBack,
}: ClansScreenProps) {
  const { language: appLang } = useI18n();
  const [lang, setLang] = useState<ClanLanguage>(appLang === 'fa' || appLang === 'ar' ? 'fa' : 'en');
  useEffect(() => {
    setLang(appLang === 'fa' || appLang === 'ar' ? 'fa' : 'en');
  }, [appLang]);
  const t = CLAN_I18N[lang];
  const isRtl = lang === 'fa';
  const fmtNum = useCallback(
    (n: number) => (lang === 'fa' ? formatFaNumber(n) : Math.round(n).toLocaleString('en-US')),
    [lang],
  );
  const fmtInt = useCallback(
    (n: number) => (lang === 'fa' ? toFa(n) : String(n)),
    [lang],
  );

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ text: string; tone: 'ok' | 'err' } | null>(null);

  const [myClan, setMyClan] = useState<ClanDetail | null>(null);
  const [browseClans, setBrowseClans] = useState<ClanSummary[]>([]);
  const [rankings, setRankings] = useState<ClanSummary[]>([]);
  const [wars, setWars] = useState<ClanWar[]>([]);
  const [reports, setReports] = useState<ClanChatReport[]>([]);

  const [outTab, setOutTab] = useState<OutClanTab>(
    initialInviteCode ? 'invite' : initialTab || 'browse',
  );
  const [inTab, setInTab] = useState<InClanTab>(
    initialTab === 'rankings' ? 'rankings' : 'members',
  );

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [leagueFilter, setLeagueFilter] = useState<ClanLeague | 'all'>('all');

  // Create form
  const [createName, setCreateName] = useState('');
  const [createDesc, setCreateDesc] = useState('');
  const [createEmblem, setCreateEmblem] = useState<ClanEmblemId>('shield');
  const [createBanner, setCreateBanner] = useState<ClanBannerId>('royal_purple');
  const [createJoinMode, setCreateJoinMode] = useState<ClanJoinMode>('open');

  // Settings form
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editEmblem, setEditEmblem] = useState<ClanEmblemId>('shield');
  const [editBanner, setEditBanner] = useState<ClanBannerId>('royal_purple');
  const [editJoinMode, setEditJoinMode] = useState<ClanJoinMode>('open');

  // Invite
  const [inviteInput, setInviteInput] = useState(initialInviteCode || '');
  const [copiedWhich, setCopiedWhich] = useState<'code' | 'link' | null>(null);

  // Wars form
  const [warOpponentId, setWarOpponentId] = useState('');
  const [warDuration, setWarDuration] = useState<number>(24);

  // Chat state
  const [chatMessages, setChatMessages] = useState<ClanChatMessage[]>([]);
  const [chatDraft, setChatDraft] = useState('');
  const [sendingChat, setSendingChat] = useState(false);
  const sendingChatRef = useRef(false);
  const [wsConnected, setWsConnected] = useState(false);
  const [mutedUsers, setMutedUsers] = useState<string[]>(() => loadMutedUsers());
  const [reportingMsg, setReportingMsg] = useState<ClanChatMessage | null>(null);
  const [reportReason, setReportReason] = useState('');
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // Confirmation dialog
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(null);

  const isStaff = Boolean(
    myClan &&
      (isOwnerVerified || myClan.myRole === 'leader' || myClan.myRole === 'manager'),
  );
  const isLeaderOrOwner = Boolean(
    myClan && (isOwnerVerified || myClan.myRole === 'leader'),
  );

  const showToast = useCallback((text: string, tone: 'ok' | 'err' = 'ok') => {
    setStatusMsg({ text, tone });
    if (tone === 'err') soundEngine.playWrong();
  }, []);

  useEffect(() => {
    if (initialInviteCode) {
      setInviteInput(initialInviteCode);
      setOutTab('invite');
      onClearInitialInvite?.();
    }
  }, [initialInviteCode, onClearInitialInvite]);

  const hydrateEditForm = useCallback((clan: ClanDetail) => {
    setEditName(clan.name);
    setEditDesc(clan.description);
    setEditEmblem(clan.emblem);
    setEditBanner(clan.banner);
    setEditJoinMode(clan.joinMode);
  }, []);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    try {
      let loadErr: string | null = null;
      const [mine, list, board, warRows] = await Promise.all([
        user
          ? fetchMyClan().catch((err) => {
              loadErr = err instanceof Error ? err.message : 'خطا در دریافت اطلاعات اتحاد';
              console.error('fetchMyClan error:', err);
              return null;
            })
          : Promise.resolve(null),
        fetchClansList({ q: searchQuery, league: leagueFilter }).catch((err) => {
          console.error('fetchClansList error:', err);
          return [] as ClanSummary[];
        }),
        fetchClanLeaderboard(leagueFilter).catch((err) => {
          console.error('fetchClanLeaderboard error:', err);
          return { rankings: [] as ClanSummary[], totalClans: 0 };
        }),
        fetchClanWars().catch((err) => {
          console.error('fetchClanWars error:', err);
          return [] as ClanWar[];
        }),
      ]);
      setMyClan(mine);
      if (mine) hydrateEditForm(mine);
      setBrowseClans(list);
      setRankings(board.rankings);
      setWars(warRows);
      if (loadErr && !mine) {
        setStatusMsg({
          text:
            lang === 'fa'
              ? 'خطا در ارتباط با دیتابیس اتحادها. لطفاً اتصال اینترنت را بررسی و دوباره تلاش کنید.'
              : 'Could not load clan data from database. Please retry.',
          tone: 'err',
        });
      }

      if (mine && (isOwnerVerified || mine.myRole === 'leader' || mine.myRole === 'manager')) {
        const repRows = await fetchClanReports(mine.id).catch(() => [] as ClanChatReport[]);
        setReports(repRows);
      } else {
        setReports([]);
      }
    } finally {
      setLoading(false);
    }
  }, [user, searchQuery, leagueFilter, isOwnerVerified, hydrateEditForm, lang]);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  // Real-time persistent clan chat backed directly by Cloud Firestore
  useEffect(() => {
    if (!myClan || !user) {
      setWsConnected(false);
      setChatMessages([]);
      return;
    }

    const clanId = myClan.id;
    const unsubscribe = subscribeClanChatMessages(
      clanId,
      (rows) => {
        setChatMessages(rows);
        setWsConnected(true);
      },
      (err) => {
        console.warn('Clan chat subscription error:', err);
        setWsConnected(false);
      },
    );

    return () => {
      unsubscribe();
      setWsConnected(false);
    };
  }, [myClan?.id, user]);

  useEffect(() => {
    if (inTab === 'chat') {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatMessages.length, inTab]);

  const toggleMuteUser = (uid: string) => {
    setMutedUsers((prev) => {
      const next = prev.includes(uid) ? prev.filter((x) => x !== uid) : [...prev, uid];
      try {
        localStorage.setItem(MUTED_USERS_KEY, JSON.stringify(next));
      } catch {
        // ignore storage error
      }
      return next;
    });
  };

  const handleCopy = async (kind: 'code' | 'link', value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedWhich(kind);
      soundEngine.playCoin();
      setTimeout(() => setCopiedWhich(null), 1800);
    } catch {
      showToast(value, 'ok');
    }
  };

  const handleCreateClan = async () => {
    if (!user) {
      onOpenAuth();
      return;
    }
    setBusy(true);
    soundEngine.playClick();
    try {
      const created = await createClan({
        name: createName.trim(),
        description: createDesc.trim(),
        emblem: createEmblem,
        banner: createBanner,
        joinMode: createJoinMode,
        playerName,
        skinId: progress.equipped.skin,
        frameId: progress.equipped.frame,
        isVip: isVipActive,
      });
      setMyClan(created);
      hydrateEditForm(created);
      setInTab('members');
      soundEngine.playCoin();
      showToast(lang === 'fa' ? 'اتحاد جدید ساخته شد!' : 'Clan created!');
      await refreshAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : t.errorGeneric, 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleJoinClan = async (clanId: string) => {
    if (!user) {
      onOpenAuth();
      return;
    }
    setBusy(true);
    soundEngine.playClick();
    try {
      const res = await joinClanById(clanId, {
        playerName,
        skinId: progress.equipped.skin,
        frameId: progress.equipped.frame,
        isVip: isVipActive,
      });
      if (res.status === 'joined') {
        setMyClan(res.clan);
        hydrateEditForm(res.clan);
        setInTab('members');
        soundEngine.playCoin();
        showToast(lang === 'fa' ? 'عضو اتحاد شدی!' : 'Joined clan!');
      } else {
        showToast(
          lang === 'fa'
            ? `درخواست عضویت برای «${res.clanName}» ارسال شد.`
            : `Join request sent to "${res.clanName}".`,
        );
      }
      await refreshAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : t.errorGeneric, 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleJoinByCode = async () => {
    if (!user) {
      onOpenAuth();
      return;
    }
    if (!inviteInput.trim()) return;
    setBusy(true);
    soundEngine.playClick();
    try {
      const res = await joinClanByInviteCode(inviteInput.trim(), {
        playerName,
        skinId: progress.equipped.skin,
        frameId: progress.equipped.frame,
        isVip: isVipActive,
      });
      if (res.status === 'joined') {
        setMyClan(res.clan);
        hydrateEditForm(res.clan);
        setInTab('members');
        soundEngine.playCoin();
        showToast(lang === 'fa' ? 'با کد دعوت عضو شدی!' : 'Joined via invite code!');
      } else {
        showToast(
          lang === 'fa'
            ? `درخواست عضویت برای «${res.clanName}» ثبت شد.`
            : `Join request submitted to "${res.clanName}".`,
        );
      }
      await refreshAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : t.errorGeneric, 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveSettings = async () => {
    if (!myClan) return;
    setBusy(true);
    soundEngine.playClick();
    try {
      const updated = await updateClanSettings(myClan.id, {
        name: editName.trim(),
        description: editDesc.trim(),
        emblem: editEmblem,
        banner: editBanner,
        joinMode: editJoinMode,
      });
      setMyClan(updated);
      soundEngine.playCoin();
      showToast(t.settingsSaved);
      await refreshAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : t.errorGeneric, 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleSendChat = async () => {
    if (!myClan || !chatDraft.trim() || sendingChatRef.current) return;
    const text = chatDraft.trim();
    sendingChatRef.current = true;
    setSendingChat(true);
    setChatDraft('');
    soundEngine.playClick();

    try {
      const msg = await sendClanChatMessageRest(myClan.id, text);
      setChatMessages((prev) =>
        prev.some((m) => m.id === msg.id) ? prev : [...prev, msg],
      );
    } catch (err) {
      setChatDraft((cur) => (cur.trim() ? cur : text));
      showToast(err instanceof Error ? err.message : t.errorGeneric, 'err');
    } finally {
      sendingChatRef.current = false;
      setSendingChat(false);
    }
  };

  const handleDeleteChatMsg = (msg: ClanChatMessage) => {
    if (!myClan) return;
    setConfirmDialog({
      title: lang === 'fa' ? 'حذف پیام' : 'Delete Message',
      detail:
        lang === 'fa'
          ? 'آیا از حذف این پیام از چت اتحاد مطمئن هستی؟'
          : 'Delete this message from clan chat?',
      danger: true,
      onConfirm: async () => {
        try {
          await deleteClanChatMessage(myClan.id, msg.id);
          setChatMessages((prev) =>
            prev.map((m) => (m.id === msg.id ? { ...m, deleted: true, text: '' } : m)),
          );
          showToast(lang === 'fa' ? 'پیام حذف شد.' : 'Message deleted.');
        } catch (err) {
          showToast(err instanceof Error ? err.message : t.errorGeneric, 'err');
        }
      },
    });
  };

  const handleSubmitReport = async () => {
    if (!myClan || !reportingMsg) return;
    setBusy(true);
    try {
      await reportClanChatMessage(
        myClan.id,
        reportingMsg.id,
        reportReason.trim() || (lang === 'fa' ? 'محتوای نامناسب' : 'Inappropriate content'),
      );
      setReportingMsg(null);
      setReportReason('');
      showToast(t.reportSubmitted);
      if (isStaff) {
        const repRows = await fetchClanReports(myClan.id).catch(() => [] as ClanChatReport[]);
        setReports(repRows);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : t.errorGeneric, 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleStartWar = async () => {
    if (!myClan || !warOpponentId) return;
    setBusy(true);
    soundEngine.playClick();
    try {
      await createClanWar(myClan.id, warOpponentId, warDuration);
      setWarOpponentId('');
      soundEngine.playCoin();
      showToast(lang === 'fa' ? 'چالش مسابقه گروهی ارسال شد!' : 'War challenge sent!');
      await refreshAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : t.errorGeneric, 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleAcceptWar = async (warId: string) => {
    setBusy(true);
    soundEngine.playClick();
    try {
      await acceptClanWar(warId);
      soundEngine.playCoin();
      showToast(lang === 'fa' ? 'مسابقه گروهی آغاز شد!' : 'Clan war started!');
      await refreshAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : t.errorGeneric, 'err');
    } finally {
      setBusy(false);
    }
  };

  const openReportsCount = useMemo(
    () => reports.filter((r) => r.status === 'open').length,
    [reports],
  );
  const pendingRequestsCount = myClan?.joinRequests?.length || 0;
  const availableWarOpponents = useMemo(
    () => rankings.filter((c) => c.id !== myClan?.id),
    [rankings, myClan?.id],
  );

  const inviteLinkUrl = useMemo(() => {
    if (!myClan?.inviteCode) return '';
    const base = typeof window !== 'undefined' ? window.location.origin : '';
    return `${base}/?clan_invite=${encodeURIComponent(myClan.inviteCode)}`;
  }, [myClan?.inviteCode]);

  const roleLabel = (role: 'leader' | 'manager' | 'member') =>
    role === 'leader' ? t.roleLeader : role === 'manager' ? t.roleManager : t.roleMember;

  const renderLeagueFilterPills = () => (
    <div className="flex items-center gap-1.5 overflow-x-auto pb-1 mb-3 no-scrollbar">
      <button
        type="button"
        onClick={() => setLeagueFilter('all')}
        className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-black border transition ${
          leagueFilter === 'all'
            ? 'bg-cyan-400 text-indigo-950 border-cyan-200'
            : 'bg-indigo-950/70 text-indigo-200 border-violet-300/30'
        }`}
      >
        {t.allLeagues}
      </button>
      {CLAN_LEAGUES.map((lg) => (
        <button
          key={lg.id}
          type="button"
          onClick={() => setLeagueFilter(lg.id)}
          className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-black border transition ${
            leagueFilter === lg.id
              ? `bg-gradient-to-l ${lg.bgClass} ${lg.borderClass} ${lg.colorClass}`
              : 'bg-indigo-950/70 text-indigo-200 border-violet-300/30'
          }`}
        >
          {lang === 'fa' ? lg.labelFa : lg.labelEn}
        </button>
      ))}
    </div>
  );

  const renderClanForm = (mode: 'create' | 'settings') => {
    const isCreate = mode === 'create';
    const nameVal = isCreate ? createName : editName;
    const setNameVal = isCreate ? setCreateName : setEditName;
    const descVal = isCreate ? createDesc : editDesc;
    const setDescVal = isCreate ? setCreateDesc : setEditDesc;
    const emblemVal = isCreate ? createEmblem : editEmblem;
    const setEmblemVal = isCreate ? setCreateEmblem : setEditEmblem;
    const bannerVal = isCreate ? createBanner : editBanner;
    const setBannerVal = isCreate ? setCreateBanner : setEditBanner;
    const joinModeVal = isCreate ? createJoinMode : editJoinMode;
    const setJoinModeVal = isCreate ? setCreateJoinMode : setEditJoinMode;

    return (
      <div className="glass-stage rounded-3xl p-4 space-y-4">
        <div className="flex items-center gap-3">
          <ClanEmblem emblem={emblemVal} banner={bannerVal} size="lg" />
          <div className="min-w-0 flex-1">
            <div className="text-lg font-black text-white truncate">
              {nameVal.trim() || t.clanNamePlaceholder}
            </div>
            <div className="text-xs text-cyan-200/90 line-clamp-2">
              {descVal.trim() || t.clanDescPlaceholder}
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs font-extrabold text-cyan-200 mb-1.5">{t.clanName}</label>
          <input
            type="text"
            maxLength={28}
            value={nameVal}
            onChange={(e) => setNameVal(e.target.value)}
            placeholder={t.clanNamePlaceholder}
            className="w-full min-h-[46px] rounded-2xl border-2 border-violet-300/40 bg-indigo-950/80 px-4 text-sm font-bold text-white outline-none focus:border-cyan-400"
          />
        </div>

        <div>
          <label className="block text-xs font-extrabold text-cyan-200 mb-1.5">{t.clanDesc}</label>
          <textarea
            rows={3}
            maxLength={300}
            value={descVal}
            onChange={(e) => setDescVal(e.target.value)}
            placeholder={t.clanDescPlaceholder}
            className="w-full rounded-2xl border-2 border-violet-300/40 bg-indigo-950/80 p-3 text-sm font-semibold text-white outline-none focus:border-cyan-400"
          />
        </div>

        <div>
          <div className="text-xs font-extrabold text-cyan-200 mb-2">{t.chooseEmblem}</div>
          <div className="grid grid-cols-6 gap-2">
            {CLAN_EMBLEMS.map((em) => (
              <button
                key={em.id}
                type="button"
                onClick={() => setEmblemVal(em.id)}
                aria-label={lang === 'fa' ? em.labelFa : em.labelEn}
                className={`p-1 rounded-2xl border-2 transition flex items-center justify-center ${
                  emblemVal === em.id
                    ? 'border-amber-300 bg-amber-400/20 scale-105'
                    : 'border-violet-300/25 bg-indigo-950/50'
                }`}
              >
                <ClanEmblem emblem={em.id} banner={bannerVal} size="sm" />
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="text-xs font-extrabold text-cyan-200 mb-2">{t.chooseBanner}</div>
          <div className="grid grid-cols-3 gap-2">
            {CLAN_BANNERS.map((bn) => (
              <button
                key={bn.id}
                type="button"
                onClick={() => setBannerVal(bn.id)}
                className={`min-h-[40px] rounded-xl bg-gradient-to-l ${bn.gradientClass} border-2 px-2 text-[11px] font-black text-white transition ${
                  bannerVal === bn.id ? 'border-amber-300 scale-[1.03]' : 'border-white/20'
                }`}
              >
                {lang === 'fa' ? bn.labelFa : bn.labelEn}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="text-xs font-extrabold text-cyan-200 mb-2">{t.joinMode}</div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setJoinModeVal('open')}
              className={`min-h-[44px] rounded-2xl border-2 text-xs font-black ${
                joinModeVal === 'open'
                  ? 'border-emerald-300 bg-emerald-500/25 text-emerald-100'
                  : 'border-violet-300/25 bg-indigo-950/60 text-indigo-200'
              }`}
            >
              {t.joinModeOpen}
            </button>
            <button
              type="button"
              onClick={() => setJoinModeVal('approval')}
              className={`min-h-[44px] rounded-2xl border-2 text-xs font-black ${
                joinModeVal === 'approval'
                  ? 'border-amber-300 bg-amber-500/25 text-amber-100'
                  : 'border-violet-300/25 bg-indigo-950/60 text-indigo-200'
              }`}
            >
              {t.joinModeApproval}
            </button>
          </div>
        </div>

        <button
          type="button"
          disabled={busy || nameVal.trim().length < 3}
          onClick={isCreate ? handleCreateClan : handleSaveSettings}
          className="btn-3d btn-3d-gold w-full min-h-[52px] rounded-2xl text-sm font-black disabled:opacity-50"
        >
          {isCreate ? t.createClanBtn : t.saveSettingsBtn}
        </button>
      </div>
    );
  };

  const renderRankingsSection = () => (
    <div>
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-base font-black text-amber-300 flex items-center gap-1.5">
          <Trophy className="h-4 w-4" />
          <span>{t.globalLeaderboardTitle}</span>
        </h3>
      </div>
      {renderLeagueFilterPills()}
      {rankings.length === 0 ? (
        <div className="glass-stage rounded-3xl p-8 text-center text-sm font-bold text-indigo-200">
          {loading ? t.loading : t.noRankings}
        </div>
      ) : (
        <div className="space-y-2.5">
          {rankings.map((clan) => {
            const bannerCfg = getClanBannerConfig(clan.banner);
            return (
              <div
                key={clan.id}
                className={`rounded-2xl border p-3 bg-gradient-to-l ${bannerCfg.gradientClass} border-white/25 flex items-center gap-3`}
              >
                <div className="w-8 text-center text-lg font-black text-amber-300 tabular-nums shrink-0">
                  #{fmtInt(clan.rank)}
                </div>
                <ClanEmblem emblem={clan.emblem} banner={clan.banner} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-sm font-black text-white truncate">{clan.name}</span>
                    {clan.leaderIsOwner && <VerifiedBadge size="xs" />}
                    <ClanLeagueBadge league={clan.league} lang={lang} compact />
                  </div>
                  <div className="text-[11px] font-bold text-cyan-100/90 flex items-center gap-2 mt-0.5 flex-wrap">
                    <span>
                      {t.level} {fmtInt(clan.level)}
                    </span>
                    <span>·</span>
                    <span>
                      {fmtInt(clan.memberCount)}/{fmtInt(clan.maxMembers)} {t.members}
                    </span>
                  </div>
                </div>
                <div className="text-end shrink-0">
                  <div className="text-base font-black text-amber-300 tabular-nums">
                    {fmtNum(clan.score)}
                  </div>
                  <div className="text-[10px] font-bold text-white/80">{t.score}</div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  const renderWarsSection = () => {
    const activeWars = wars.filter((w) => w.status === 'active');
    const pendingWars = wars.filter((w) => w.status === 'pending');
    const pastWars = wars.filter((w) => w.status === 'finished');

    const renderWarCard = (war: ClanWar) => {
      const canAccept =
        war.status === 'pending' &&
        myClan &&
        war.opponentClanId === myClan.id &&
        isStaff;
      const endsText = war.endsAt
        ? new Date(war.endsAt).toLocaleString(lang === 'fa' ? 'fa-IR' : 'en-US', {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          })
        : '';

      return (
        <div
          key={war.id}
          className="glass-stage rounded-3xl p-4 border border-violet-300/35 space-y-3"
        >
          <div className="flex items-center justify-between gap-2 text-[11px] font-black">
            <span
              className={`px-2.5 py-0.5 rounded-full border ${
                war.status === 'active'
                  ? 'bg-emerald-500/25 border-emerald-300/60 text-emerald-200'
                  : war.status === 'pending'
                    ? 'bg-amber-500/25 border-amber-300/60 text-amber-200'
                    : 'bg-slate-600/35 border-slate-300/40 text-slate-200'
              }`}
            >
              {war.status === 'active'
                ? t.warStatusActive
                : war.status === 'pending'
                  ? t.warStatusPending
                  : t.warStatusFinished}
            </span>
            <span className="text-cyan-200">
              {war.status === 'active' && endsText
                ? `${t.warEndsAt}: ${endsText}`
                : `${fmtInt(war.durationHours)}h`}
            </span>
          </div>

          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
            <div className="flex flex-col items-center text-center gap-1 min-w-0">
              <ClanEmblem emblem={war.challengerEmblem} banner={war.challengerBanner} size="sm" />
              <div className="text-xs font-black text-white truncate max-w-full">
                {war.challengerName}
              </div>
              <div className="text-lg font-black text-amber-300 tabular-nums">
                {fmtNum(war.challengerScore)}
              </div>
            </div>
            <div className="text-xs font-black text-rose-300 px-1">{t.warVs}</div>
            <div className="flex flex-col items-center text-center gap-1 min-w-0">
              <ClanEmblem emblem={war.opponentEmblem} banner={war.opponentBanner} size="sm" />
              <div className="text-xs font-black text-white truncate max-w-full">
                {war.opponentName}
              </div>
              <div className="text-lg font-black text-cyan-300 tabular-nums">
                {fmtNum(war.opponentScore)}
              </div>
            </div>
          </div>

          {war.status === 'finished' && (
            <div className="text-center text-xs font-black text-amber-200 bg-amber-500/15 rounded-xl py-1.5">
              {war.winnerClanId === null
                ? t.warDraw
                : `${t.warWinner}: ${
                    war.winnerClanId === war.challengerClanId
                      ? war.challengerName
                      : war.opponentName
                  }`}
            </div>
          )}

          {canAccept && (
            <button
              type="button"
              disabled={busy}
              onClick={() => handleAcceptWar(war.id)}
              className="btn-3d btn-3d-gold w-full min-h-[44px] rounded-2xl text-xs font-black"
            >
              {t.acceptWar}
            </button>
          )}
        </div>
      );
    };

    return (
      <div className="space-y-4">
        {myClan && isStaff && (
          <div className="glass-stage rounded-3xl p-4 space-y-3 border border-amber-300/40">
            <div className="text-sm font-black text-amber-300 flex items-center gap-1.5">
              <Swords className="h-4 w-4" />
              <span>{t.challengeClan}</span>
            </div>
            <div className="text-[11px] font-bold text-cyan-200">{t.warBonusNote}</div>
            {availableWarOpponents.length === 0 ? (
              <div className="text-xs text-indigo-200">{t.warNoOpponentClans}</div>
            ) : (
              <>
                <select
                  value={warOpponentId}
                  onChange={(e) => setWarOpponentId(e.target.value)}
                  className="w-full min-h-[46px] rounded-2xl border-2 border-violet-300/40 bg-indigo-950/90 px-3 text-sm font-bold text-white"
                >
                  <option value="">{t.selectOpponent}</option>
                  {availableWarOpponents.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({fmtNum(c.score)})
                    </option>
                  ))}
                </select>
                <div className="grid grid-cols-4 gap-2">
                  {[6, 12, 24, 48].map((h) => (
                    <button
                      key={h}
                      type="button"
                      onClick={() => setWarDuration(h)}
                      className={`min-h-[38px] rounded-xl text-xs font-black border ${
                        warDuration === h
                          ? 'bg-cyan-400 text-indigo-950 border-cyan-200'
                          : 'bg-indigo-950/70 text-indigo-200 border-violet-300/30'
                      }`}
                    >
                      {fmtInt(h)}h
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  disabled={busy || !warOpponentId}
                  onClick={handleStartWar}
                  className="btn-3d btn-3d-gold w-full min-h-[46px] rounded-2xl text-xs font-black disabled:opacity-50"
                >
                  {t.startWarBtn}
                </button>
              </>
            )}
          </div>
        )}

        {activeWars.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-xs font-black text-emerald-300">{t.activeWars}</h4>
            {activeWars.map(renderWarCard)}
          </div>
        )}

        {pendingWars.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-xs font-black text-amber-300">{t.pendingWarChallenges}</h4>
            {pendingWars.map(renderWarCard)}
          </div>
        )}

        {pastWars.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-xs font-black text-indigo-200">{t.pastWars}</h4>
            {pastWars.slice(0, 12).map(renderWarCard)}
          </div>
        )}

        {wars.length === 0 && (
          <div className="glass-stage rounded-3xl p-8 text-center text-sm font-bold text-indigo-200">
            {t.noWars}
          </div>
        )}
      </div>
    );
  };

  const renderMyClanView = () => {
    if (!myClan) return null;
    const bannerCfg = getClanBannerConfig(myClan.banner);
    const lvlInfo = getClanLevelInfo(myClan.xp);

    return (
      <div className="space-y-4">
        {/* Hero Banner */}
        <section
          className={`rounded-3xl p-4 bg-gradient-to-br ${bannerCfg.gradientClass} border-2 border-white/30 shadow-[0_12px_30px_rgba(0,0,0,0.45)] space-y-3`}
        >
          <div className="flex items-start gap-3">
            <ClanEmblem emblem={myClan.emblem} banner={myClan.banner} size="lg" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-xl font-black text-white truncate">{myClan.name}</h3>
                <ClanLeagueBadge league={myClan.league} lang={lang} compact />
              </div>
              {myClan.description && (
                <p className="text-xs font-semibold text-white/90 mt-1 line-clamp-2">
                  {myClan.description}
                </p>
              )}
              <div className="mt-2 flex items-center gap-2 flex-wrap text-[11px] font-black text-amber-200">
                <span>
                  {t.rank}: #{fmtInt(myClan.rank)}
                </span>
                <span>·</span>
                <span>
                  {myClan.myRole ? roleLabel(myClan.myRole) : ''}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-2xl bg-black/25 border border-white/15 p-2 text-center">
              <div className="text-base font-black text-amber-300 tabular-nums">
                {fmtNum(myClan.score)}
              </div>
              <div className="text-[10px] font-bold text-white/80">{t.score}</div>
            </div>
            <div className="rounded-2xl bg-black/25 border border-white/15 p-2 text-center">
              <div className="text-base font-black text-cyan-200 tabular-nums">
                {fmtInt(myClan.level)}
              </div>
              <div className="text-[10px] font-bold text-white/80">{t.level}</div>
            </div>
            <div className="rounded-2xl bg-black/25 border border-white/15 p-2 text-center">
              <div className="text-base font-black text-emerald-200 tabular-nums">
                {fmtInt(myClan.memberCount)}/{fmtInt(myClan.maxMembers)}
              </div>
              <div className="text-[10px] font-bold text-white/80">{t.members}</div>
            </div>
          </div>

          {/* XP bar */}
          <div>
            <div className="flex items-center justify-between text-[10px] font-bold text-white/85 mb-1">
              <span>
                {t.level} {fmtInt(lvlInfo.level)}
              </span>
              <span>
                {fmtNum(lvlInfo.currentXp)} / {fmtNum(lvlInfo.nextLevelXp)} {t.xpToNext}
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-black/35 overflow-hidden border border-white/15">
              <div
                className="h-full rounded-full bg-gradient-to-l from-amber-300 to-cyan-300 transition-all duration-500"
                style={{ width: `${lvlInfo.progressPct}%` }}
              />
            </div>
          </div>

          {/* Invite Code & Link */}
          {myClan.inviteCode && (
            <div className="flex items-center gap-2 flex-wrap pt-1">
              <div className="flex items-center gap-1.5 rounded-xl bg-black/30 border border-white/20 px-3 py-1.5 text-xs font-black text-amber-200 tracking-wider">
                <span>{t.inviteCode}:</span>
                <span dir="ltr">{myClan.inviteCode}</span>
              </div>
              <button
                type="button"
                onClick={() => handleCopy('code', myClan.inviteCode)}
                className="btn-3d btn-3d-cyan min-h-[34px] rounded-xl px-2.5 text-[11px] font-black flex items-center gap-1"
              >
                {copiedWhich === 'code' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedWhich === 'code' ? t.copied : t.copyCode}</span>
              </button>
              <button
                type="button"
                onClick={() => handleCopy('link', inviteLinkUrl)}
                className="btn-3d btn-3d-purple min-h-[34px] rounded-xl px-2.5 text-[11px] font-black flex items-center gap-1"
              >
                {copiedWhich === 'link' ? <Check className="h-3.5 w-3.5" /> : <Link2 className="h-3.5 w-3.5" />}
                <span>{copiedWhich === 'link' ? t.copied : t.copyLink}</span>
              </button>
            </div>
          )}
        </section>

        {/* Sub Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {(
            [
              { id: 'members', label: t.tabMembers, Icon: Users, badge: 0 },
              { id: 'chat', label: t.tabChat, Icon: MessageSquare, badge: 0 },
              { id: 'wars', label: t.tabWars, Icon: Swords, badge: 0 },
              { id: 'rankings', label: t.tabRankings, Icon: Trophy, badge: 0 },
              ...(isStaff
                ? [
                    {
                      id: 'requests',
                      label: t.tabRequests,
                      Icon: ShieldAlert,
                      badge: pendingRequestsCount + openReportsCount,
                    },
                  ]
                : []),
              ...(isLeaderOrOwner
                ? [{ id: 'settings', label: t.tabSettings, Icon: Settings, badge: 0 }]
                : []),
            ] as { id: InClanTab; label: string; Icon: typeof Users; badge: number }[]
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setInTab(item.id)}
              className={`shrink-0 min-h-[42px] rounded-2xl px-3.5 text-xs font-black flex items-center gap-1.5 border transition relative ${
                inTab === item.id
                  ? 'bg-cyan-400 text-indigo-950 border-cyan-200'
                  : 'bg-indigo-950/75 text-indigo-200 border-violet-300/30'
              }`}
            >
              <item.Icon className="h-4 w-4" />
              <span>{item.label}</span>
              {item.badge > 0 && (
                <span className="rounded-full bg-rose-500 text-white px-1.5 py-0.5 text-[9px] font-black leading-none">
                  {fmtInt(item.badge)}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Members Tab */}
        {inTab === 'members' && (
          <div className="space-y-2.5">
            {myClan.members.map((m) => {
              const isMe = m.userId === user?.uid;
              const canPromote = isLeaderOrOwner && !isMe && m.role !== 'leader';
              const canKick =
                !isMe &&
                m.role !== 'leader' &&
                (isLeaderOrOwner || (myClan.myRole === 'manager' && m.role === 'member'));
              const canTransfer = isLeaderOrOwner && !isMe && m.role !== 'leader';

              return (
                <div
                  key={m.userId}
                  className="glass-stage rounded-2xl p-3 flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-sm font-black text-white truncate">
                          {m.playerName}
                        </span>
                        {isMe && (
                          <span className="text-[10px] font-black text-cyan-300">({t.you})</span>
                        )}
                        {m.isVerifiedOwner && (
                          <>
                            <VerifiedBadge size="xs" />
                            <OwnerBadge size="xs" />
                          </>
                        )}
                        {m.isVip && !m.isVerifiedOwner && <VipBadge size="xs" />}
                      </div>
                      <div className="flex items-center gap-2 text-[11px] font-bold text-indigo-200 mt-0.5">
                        <span className="inline-flex items-center gap-1 text-amber-300">
                          {m.role === 'leader' ? (
                            <Crown className="h-3 w-3" />
                          ) : m.role === 'manager' ? (
                            <ShieldCheck className="h-3 w-3" />
                          ) : (
                            <Shield className="h-3 w-3" />
                          )}
                          {roleLabel(m.role)}
                        </span>
                        <span>·</span>
                        <span>
                          {t.contributed}: {fmtNum(m.contributedScore)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {(canPromote || canKick || canTransfer) && (
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {canPromote && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={async () => {
                            setBusy(true);
                            try {
                              const nextRole = m.role === 'manager' ? 'member' : 'manager';
                              const updated = await updateClanMemberRole(myClan.id, m.userId, nextRole);
                              setMyClan(updated);
                            } catch (err) {
                              showToast(err instanceof Error ? err.message : t.errorGeneric, 'err');
                            } finally {
                              setBusy(false);
                            }
                          }}
                          className="rounded-xl bg-cyan-500/20 border border-cyan-300/40 px-2.5 py-1.5 text-[10px] font-black text-cyan-100"
                        >
                          {m.role === 'manager' ? t.demoteMember : t.promoteManager}
                        </button>
                      )}
                      {canTransfer && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            setConfirmDialog({
                              title: t.confirmTransferTitle,
                              detail: m.playerName,
                              onConfirm: async () => {
                                const updated = await transferClanLeadership(myClan.id, m.userId);
                                setMyClan(updated);
                                await refreshAll();
                              },
                            })
                          }
                          className="rounded-xl bg-amber-500/20 border border-amber-300/40 px-2.5 py-1.5 text-[10px] font-black text-amber-200"
                        >
                          {t.transferLeader}
                        </button>
                      )}
                      {canKick && (
                        <>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              setConfirmDialog({
                                title: t.confirmKickTitle,
                                detail: m.playerName,
                                danger: true,
                                onConfirm: async () => {
                                  const updated = await kickClanMember(myClan.id, m.userId);
                                  setMyClan(updated);
                                  await refreshAll();
                                },
                              })
                            }
                            className="rounded-xl bg-orange-500/20 border border-orange-300/40 px-2.5 py-1.5 text-[10px] font-black text-orange-200 flex items-center gap-1"
                          >
                            <UserMinus className="h-3 w-3" />
                            <span>{t.kickMember}</span>
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              setConfirmDialog({
                                title: t.confirmBanTitle,
                                detail: m.playerName,
                                danger: true,
                                onConfirm: async () => {
                                  const updated = await banClanMember(
                                    myClan.id,
                                    m.userId,
                                    'Violated clan rules',
                                    m.playerName,
                                  );
                                  setMyClan(updated);
                                  await refreshAll();
                                },
                              })
                            }
                            className="rounded-xl bg-rose-500/20 border border-rose-300/40 px-2.5 py-1.5 text-[10px] font-black text-rose-200 flex items-center gap-1"
                          >
                            <Ban className="h-3 w-3" />
                            <span>{t.banMember}</span>
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            {/* Leave / Disband button */}
            <div className="pt-2">
              {myClan.myRole === 'leader' && myClan.memberCount > 1 && (
                <div className="text-[11px] font-bold text-amber-200 bg-amber-500/15 border border-amber-300/40 rounded-2xl p-2.5 mb-2 text-center">
                  {t.transferFirstWarning}
                </div>
              )}
              <button
                type="button"
                disabled={busy || (myClan.myRole === 'leader' && myClan.memberCount > 1)}
                onClick={() =>
                  setConfirmDialog({
                    title:
                      myClan.myRole === 'leader' && myClan.memberCount === 1
                        ? t.confirmDisbandTitle
                        : t.confirmLeaveTitle,
                    danger: true,
                    onConfirm: async () => {
                      await leaveClan(myClan.id);
                      setMyClan(null);
                      setChatMessages([]);
                      await refreshAll();
                    },
                  })
                }
                className="btn-3d btn-3d-red w-full min-h-[46px] rounded-2xl text-xs font-black flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <LogOut className="h-4 w-4" />
                <span>
                  {myClan.myRole === 'leader' && myClan.memberCount === 1
                    ? t.disbandClan
                    : t.leaveClan}
                </span>
              </button>
            </div>
          </div>
        )}

        {/* Chat Tab */}
        {inTab === 'chat' && (
          <div className="glass-stage rounded-3xl p-3 flex flex-col gap-3 h-[440px]">
            <div className="flex items-center justify-between text-[11px] font-black px-1">
              <span
                className={`inline-flex items-center gap-1.5 ${
                  wsConnected ? 'text-emerald-300' : 'text-amber-300'
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    wsConnected ? 'bg-emerald-400' : 'bg-amber-400 animate-pulse'
                  }`}
                />
                <span>{wsConnected ? t.liveConnected : t.liveConnecting}</span>
              </span>
              <span className="text-indigo-200">{myClan.name}</span>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {chatMessages.length === 0 ? (
                <div className="h-full flex items-center justify-center text-xs font-bold text-indigo-200 text-center px-4">
                  {t.noMessages}
                </div>
              ) : (
                chatMessages.map((msg) => {
                  const isMine = msg.userId === user?.uid;
                  const isMuted = mutedUsers.includes(msg.userId);
                  return (
                    <div
                      key={msg.id}
                      className={`rounded-2xl p-2.5 border ${
                        isMine
                          ? 'bg-cyan-500/20 border-cyan-300/40 ms-6'
                          : 'bg-indigo-950/75 border-violet-300/25 me-6'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <div className="flex items-center gap-1 flex-wrap min-w-0">
                          <span className="text-[11px] font-black text-amber-200 truncate">
                            {msg.playerName}
                          </span>
                          {msg.isVerifiedOwner && <VerifiedBadge size="xs" />}
                          {msg.isVip && !msg.isVerifiedOwner && <VipBadge size="xs" compact />}
                          {isMuted && (
                            <span className="text-[9px] font-black text-rose-300">
                              [{t.mutedBadge}]
                            </span>
                          )}
                        </div>
                        {!msg.deleted && (
                          <div className="flex items-center gap-1 shrink-0">
                            {!isMine && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => toggleMuteUser(msg.userId)}
                                  aria-label={isMuted ? t.unmuteUser : t.muteUser}
                                  className="p-1 rounded-lg bg-black/25 text-indigo-200 hover:text-white"
                                >
                                  {isMuted ? (
                                    <Volume2 className="h-3 w-3" />
                                  ) : (
                                    <VolumeX className="h-3 w-3" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setReportingMsg(msg);
                                    setReportReason('');
                                  }}
                                  aria-label={t.reportMsg}
                                  className="p-1 rounded-lg bg-black/25 text-amber-300 hover:text-amber-100"
                                >
                                  <Flag className="h-3 w-3" />
                                </button>
                              </>
                            )}
                            {(isMine || isStaff) && (
                              <button
                                type="button"
                                onClick={() => handleDeleteChatMsg(msg)}
                                aria-label={lang === 'fa' ? 'حذف پیام' : 'Delete message'}
                                className="p-1 rounded-lg bg-black/25 text-rose-300 hover:text-rose-100"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                      <p
                        dir="auto"
                        className={`text-xs font-semibold leading-relaxed break-words ${
                          msg.deleted
                            ? 'italic text-slate-400'
                            : isMuted
                              ? 'italic text-slate-400'
                              : 'text-white'
                        }`}
                      >
                        {msg.deleted
                          ? t.msgDeleted
                          : isMuted
                            ? '••••••••'
                            : msg.text}
                      </p>
                    </div>
                  );
                })
              )}
              <div ref={chatEndRef} />
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                dir="auto"
                maxLength={400}
                value={chatDraft}
                disabled={sendingChat}
                onChange={(e) => setChatDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (
                    e.key === 'Enter' &&
                    !e.shiftKey &&
                    !e.nativeEvent.isComposing &&
                    !sendingChatRef.current
                  ) {
                    e.preventDefault();
                    void handleSendChat();
                  }
                }}
                placeholder={t.chatPlaceholder}
                className="flex-1 min-h-[44px] rounded-2xl border-2 border-violet-300/40 bg-indigo-950/90 px-3 text-xs sm:text-sm font-bold text-white outline-none focus:border-cyan-400 disabled:opacity-60"
              />
              <button
                type="button"
                disabled={!chatDraft.trim() || sendingChat}
                onClick={handleSendChat}
                aria-label={t.send}
                className="btn-3d btn-3d-gold flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-2xl disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* Manage / Requests / Reports Tab */}
        {inTab === 'requests' && isStaff && (
          <div className="space-y-4">
            {/* Pending join requests */}
            <section className="glass-stage rounded-3xl p-4 space-y-2.5">
              <h4 className="text-sm font-black text-amber-300 flex items-center gap-1.5">
                <UserPlus className="h-4 w-4" />
                <span>{t.pendingRequests}</span>
              </h4>
              {!myClan.joinRequests || myClan.joinRequests.length === 0 ? (
                <div className="text-xs font-bold text-indigo-200">{t.noPendingRequests}</div>
              ) : (
                myClan.joinRequests.map((req) => (
                  <div
                    key={req.userId}
                    className="flex items-center justify-between gap-2 rounded-2xl bg-indigo-950/75 border border-violet-300/25 p-2.5"
                  >
                    <div className="text-xs font-black text-white truncate">{req.playerName}</div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={async () => {
                          setBusy(true);
                          try {
                            const updated = await reviewClanJoinRequest(
                              myClan.id,
                              req.userId,
                              'approve',
                            );
                            setMyClan(updated);
                            await refreshAll();
                          } catch (err) {
                            showToast(err instanceof Error ? err.message : t.errorGeneric, 'err');
                          } finally {
                            setBusy(false);
                          }
                        }}
                        className="rounded-xl bg-emerald-500/25 border border-emerald-300/60 px-2.5 py-1 text-[10px] font-black text-emerald-100"
                      >
                        {t.approve}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={async () => {
                          setBusy(true);
                          try {
                            const updated = await reviewClanJoinRequest(
                              myClan.id,
                              req.userId,
                              'reject',
                            );
                            setMyClan(updated);
                            await refreshAll();
                          } catch (err) {
                            showToast(err instanceof Error ? err.message : t.errorGeneric, 'err');
                          } finally {
                            setBusy(false);
                          }
                        }}
                        className="rounded-xl bg-rose-500/25 border border-rose-300/60 px-2.5 py-1 text-[10px] font-black text-rose-100"
                      >
                        {t.reject}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </section>

            {/* Reported chat messages */}
            <section className="glass-stage rounded-3xl p-4 space-y-2.5">
              <h4 className="text-sm font-black text-rose-300 flex items-center gap-1.5">
                <Flag className="h-4 w-4" />
                <span>{t.reportedMessages}</span>
              </h4>
              {reports.filter((r) => r.status === 'open').length === 0 ? (
                <div className="text-xs font-bold text-indigo-200">{t.noReportedMessages}</div>
              ) : (
                reports
                  .filter((r) => r.status === 'open')
                  .map((rep) => (
                    <div
                      key={rep.id}
                      className="rounded-2xl bg-indigo-950/75 border border-rose-300/35 p-3 space-y-2"
                    >
                      <div className="text-xs font-black text-rose-200">
                        {rep.targetPlayerName}
                      </div>
                      <div className="text-xs font-semibold text-white bg-black/25 rounded-xl p-2">
                        {rep.messageText}
                      </div>
                      <div className="text-[10px] font-bold text-indigo-200">
                        {t.reportedBy}: {rep.reporterPlayerName} · {t.reason}: {rep.reason}
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={async () => {
                            setBusy(true);
                            try {
                              await resolveClanReport(myClan.id, rep.id, 'delete_message');
                              await refreshAll();
                            } finally {
                              setBusy(false);
                            }
                          }}
                          className="rounded-xl bg-rose-500/30 border border-rose-300/60 px-2.5 py-1 text-[10px] font-black text-rose-100 flex items-center gap-1"
                        >
                          <Trash2 className="h-3 w-3" />
                          <span>{t.deleteReportedMsg}</span>
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={async () => {
                            setBusy(true);
                            try {
                              await banClanMember(
                                myClan.id,
                                rep.targetUserId,
                                rep.reason,
                                rep.targetPlayerName,
                              );
                              await refreshAll();
                            } catch (err) {
                              showToast(err instanceof Error ? err.message : t.errorGeneric, 'err');
                            } finally {
                              setBusy(false);
                            }
                          }}
                          className="rounded-xl bg-orange-500/25 border border-orange-300/60 px-2.5 py-1 text-[10px] font-black text-orange-100 flex items-center gap-1"
                        >
                          <Ban className="h-3 w-3" />
                          <span>{t.banMember}</span>
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={async () => {
                            setBusy(true);
                            try {
                              await resolveClanReport(myClan.id, rep.id, 'dismiss');
                              await refreshAll();
                            } finally {
                              setBusy(false);
                            }
                          }}
                          className="rounded-xl bg-slate-500/25 border border-slate-300/40 px-2.5 py-1 text-[10px] font-black text-slate-100"
                        >
                          {t.dismissReport}
                        </button>
                      </div>
                    </div>
                  ))
              )}
            </section>

            {/* Banned users */}
            <section className="glass-stage rounded-3xl p-4 space-y-2.5">
              <h4 className="text-sm font-black text-orange-300 flex items-center gap-1.5">
                <Ban className="h-4 w-4" />
                <span>{t.bannedUsers}</span>
              </h4>
              {!myClan.bannedUsers || myClan.bannedUsers.length === 0 ? (
                <div className="text-xs font-bold text-indigo-200">{t.noBannedUsers}</div>
              ) : (
                myClan.bannedUsers.map((b) => (
                  <div
                    key={b.userId}
                    className="flex items-center justify-between gap-2 rounded-2xl bg-indigo-950/75 border border-orange-300/25 p-2.5"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-black text-white truncate">{b.playerName}</div>
                      <div className="text-[10px] text-indigo-200 truncate">{b.reason}</div>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          const updated = await unbanClanUser(myClan.id, b.userId);
                          setMyClan(updated);
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="rounded-xl bg-emerald-500/25 border border-emerald-300/50 px-2.5 py-1 text-[10px] font-black text-emerald-100 shrink-0"
                    >
                      {t.unbanMember}
                    </button>
                  </div>
                ))
              )}
            </section>
          </div>
        )}

        {inTab === 'wars' && renderWarsSection()}
        {inTab === 'rankings' && renderRankingsSection()}
        {inTab === 'settings' && isLeaderOrOwner && renderClanForm('settings')}
      </div>
    );
  };

  const renderOutOfClanView = () => (
    <div className="space-y-4">
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
        {(
          [
            { id: 'browse', label: t.tabBrowse, Icon: Search },
            { id: 'create', label: t.tabCreate, Icon: Shield },
            { id: 'invite', label: t.tabInvite, Icon: Link2 },
            { id: 'rankings', label: t.tabRankings, Icon: Trophy },
            { id: 'wars', label: t.tabWars, Icon: Swords },
          ] as { id: OutClanTab; label: string; Icon: typeof Search }[]
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setOutTab(item.id)}
            className={`shrink-0 min-h-[42px] rounded-2xl px-3.5 text-xs font-black flex items-center gap-1.5 border transition ${
              outTab === item.id
                ? 'bg-cyan-400 text-indigo-950 border-cyan-200'
                : 'bg-indigo-950/75 text-indigo-200 border-violet-300/30'
            }`}
          >
            <item.Icon className="h-4 w-4" />
            <span>{item.label}</span>
          </button>
        ))}
      </div>

      {!user && (outTab === 'create' || outTab === 'invite') && (
        <div className="glass-stage rounded-3xl p-6 text-center space-y-3 border border-amber-300/40">
          <Shield className="h-12 w-12 mx-auto text-amber-300" />
          <h3 className="text-lg font-black text-white">{t.signInRequiredTitle}</h3>
          <p className="text-xs font-semibold text-indigo-200 leading-relaxed">
            {t.signInRequiredDesc}
          </p>
          <button
            type="button"
            onClick={onOpenAuth}
            className="btn-3d btn-3d-gold min-h-[48px] rounded-2xl px-6 text-sm font-black inline-flex items-center gap-2"
          >
            <LogIn className="h-4 w-4" />
            <span>{t.signInBtn}</span>
          </button>
        </div>
      )}

      {outTab === 'browse' && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-cyan-300 absolute top-1/2 -translate-y-1/2 start-3" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.searchPlaceholder}
                className="w-full min-h-[44px] rounded-2xl border-2 border-violet-300/35 bg-indigo-950/80 ps-9 pe-3 text-sm font-bold text-white outline-none focus:border-cyan-400"
              />
            </div>
          </div>

          {renderLeagueFilterPills()}

          {browseClans.length === 0 ? (
            <div className="glass-stage rounded-3xl p-8 text-center text-sm font-bold text-indigo-200">
              {loading ? t.loading : t.noClansFound}
            </div>
          ) : (
            <div className="space-y-2.5">
              {browseClans.map((clan) => {
                const isFull = clan.memberCount >= clan.maxMembers;
                return (
                  <div
                    key={clan.id}
                    className="glass-stage rounded-3xl p-3.5 flex items-center gap-3"
                  >
                    <ClanEmblem emblem={clan.emblem} banner={clan.banner} size="md" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-sm font-black text-white truncate">{clan.name}</span>
                        {clan.leaderIsOwner && <VerifiedBadge size="xs" />}
                        <ClanLeagueBadge league={clan.league} lang={lang} compact />
                      </div>
                      {clan.description && (
                        <p className="text-[11px] font-semibold text-indigo-200 line-clamp-1 mt-0.5">
                          {clan.description}
                        </p>
                      )}
                      <div className="text-[11px] font-bold text-cyan-200 flex items-center gap-2 mt-1 flex-wrap">
                        <span>#{fmtInt(clan.rank)}</span>
                        <span>·</span>
                        <span>
                          {t.level} {fmtInt(clan.level)}
                        </span>
                        <span>·</span>
                        <span>
                          {fmtNum(clan.score)} {t.score}
                        </span>
                        <span>·</span>
                        <span>
                          {fmtInt(clan.memberCount)}/{fmtInt(clan.maxMembers)}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busy || isFull || clan.hasPendingRequest}
                      onClick={() => handleJoinClan(clan.id)}
                      className="btn-3d btn-3d-gold shrink-0 min-h-[40px] rounded-2xl px-3 text-xs font-black disabled:opacity-50"
                    >
                      {isFull
                        ? t.fullClan
                        : clan.hasPendingRequest
                          ? t.requestSent
                          : clan.joinMode === 'approval'
                            ? t.requestJoinBtn
                            : t.joinBtn}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {user && outTab === 'create' && renderClanForm('create')}

      {user && outTab === 'invite' && (
        <div className="glass-stage rounded-3xl p-5 space-y-3">
          <h3 className="text-base font-black text-amber-300">{t.enterInviteCode}</h3>
          <p className="text-xs font-semibold text-indigo-200">{t.inviteHint}</p>
          <input
            type="text"
            dir="ltr"
            maxLength={20}
            value={inviteInput}
            onChange={(e) => setInviteInput(e.target.value.toUpperCase())}
            placeholder={t.invitePlaceholder}
            className="w-full min-h-[48px] rounded-2xl border-2 border-violet-300/40 bg-indigo-950/90 px-4 text-center text-base font-black tracking-widest text-amber-200 outline-none focus:border-cyan-400"
          />
          <button
            type="button"
            disabled={busy || inviteInput.trim().length < 5}
            onClick={handleJoinByCode}
            className="btn-3d btn-3d-gold w-full min-h-[48px] rounded-2xl text-sm font-black disabled:opacity-50"
          >
            {t.joinByCodeBtn}
          </button>
        </div>
      )}

      {outTab === 'rankings' && renderRankingsSection()}
      {outTab === 'wars' && renderWarsSection()}
    </div>
  );

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      className="animate-screen-enter flex min-h-dvh w-full flex-col px-4 py-4 sm:px-6 max-w-2xl mx-auto pb-28"
    >
      <header className="flex items-center justify-between gap-2 mb-4">
        <button
          type="button"
          onClick={onBack}
          aria-label={t.back}
          className="btn-3d btn-3d-purple flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl"
        >
          {isRtl ? <ArrowRight className="h-6 w-6" /> : <ArrowLeft className="h-6 w-6" />}
        </button>

        <div className="text-center min-w-0">
          <h2 className="text-2xl sm:text-3xl font-black text-amber-300 drop-shadow-[0_3px_0_rgba(59,7,100,0.9)] truncate">
            {t.title}
          </h2>
          <p className="text-[11px] font-bold text-cyan-200 truncate">{t.subtitle}</p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setLang((prev) => (prev === 'fa' ? 'en' : 'fa'))}
            aria-label="Toggle language"
            className="btn-3d btn-3d-cyan flex h-11 px-2.5 items-center justify-center gap-1 rounded-2xl text-xs font-black"
          >
            <Globe className="h-4 w-4" />
            <span>{t.langToggle}</span>
          </button>
          <button
            type="button"
            onClick={refreshAll}
            aria-label={t.refresh}
            className="btn-3d btn-3d-purple flex h-11 w-11 items-center justify-center rounded-2xl"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </header>

      {statusMsg && (
        <div
          className={`mb-3 rounded-2xl border px-3.5 py-2.5 text-xs font-black flex items-center justify-between gap-2 ${
            statusMsg.tone === 'err'
              ? 'bg-rose-500/20 border-rose-300/60 text-rose-100'
              : 'bg-emerald-500/20 border-emerald-300/60 text-emerald-100'
          }`}
        >
          <span>{statusMsg.text}</span>
          <button type="button" onClick={() => setStatusMsg(null)} aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {myClan ? renderMyClanView() : renderOutOfClanView()}

      {/* Report Message Modal */}
      {reportingMsg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="glass-stage w-full max-w-sm rounded-3xl p-5 border-2 border-amber-300/60 space-y-3">
            <h3 className="text-base font-black text-amber-300">{t.reportModalTitle}</h3>
            <div className="rounded-xl bg-black/30 p-2.5 text-xs text-white/90 line-clamp-3">
              {reportingMsg.text}
            </div>
            <textarea
              rows={3}
              maxLength={220}
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              placeholder={t.reportReasonPlaceholder}
              className="w-full rounded-2xl border-2 border-violet-300/40 bg-indigo-950/90 p-3 text-xs font-bold text-white outline-none focus:border-cyan-400"
            />
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setReportingMsg(null)}
                className="btn-3d btn-3d-purple min-h-[44px] rounded-2xl text-xs font-black"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleSubmitReport}
                className="btn-3d btn-3d-gold min-h-[44px] rounded-2xl text-xs font-black"
              >
                {t.submitReport}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal (no window.confirm) */}
      {confirmDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="glass-stage w-full max-w-sm rounded-3xl p-5 border-2 border-violet-300/50 space-y-3 text-center">
            <h3 className="text-base font-black text-white">{confirmDialog.title}</h3>
            {confirmDialog.detail && (
              <div className="text-sm font-bold text-amber-300">{confirmDialog.detail}</div>
            )}
            <div className="grid grid-cols-2 gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDialog(null)}
                className="btn-3d btn-3d-purple min-h-[44px] rounded-2xl text-xs font-black"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await confirmDialog.onConfirm();
                    setConfirmDialog(null);
                  } catch (err) {
                    showToast(err instanceof Error ? err.message : t.errorGeneric, 'err');
                  } finally {
                    setBusy(false);
                  }
                }}
                className={`btn-3d min-h-[44px] rounded-2xl text-xs font-black ${
                  confirmDialog.danger ? 'btn-3d-red' : 'btn-3d-gold'
                }`}
              >
                {t.confirmAction}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
