import {
  ClanBannerId,
  ClanEmblemId,
  ClanLanguage,
  ClanLeague,
} from '../types/game';

export interface ClanLeagueConfig {
  id: ClanLeague;
  minScore: number;
  maxScore: number | null;
  labelFa: string;
  labelEn: string;
  colorClass: string;
  bgClass: string;
  borderClass: string;
  glowClass: string;
}

export const CLAN_LEAGUES: ClanLeagueConfig[] = [
  {
    id: 'bronze',
    minScore: 0,
    maxScore: 999,
    labelFa: 'برنزی',
    labelEn: 'Bronze',
    colorClass: 'text-orange-200',
    bgClass: 'from-amber-900/90 via-orange-800/85 to-amber-950/90',
    borderClass: 'border-orange-400/70',
    glowClass: 'shadow-[0_0_16px_rgba(251,146,60,0.28)]',
  },
  {
    id: 'silver',
    minScore: 1000,
    maxScore: 4999,
    labelFa: 'نقره‌ای',
    labelEn: 'Silver',
    colorClass: 'text-slate-100',
    bgClass: 'from-slate-600/90 via-slate-500/85 to-slate-800/90',
    borderClass: 'border-slate-300/80',
    glowClass: 'shadow-[0_0_16px_rgba(203,213,225,0.3)]',
  },
  {
    id: 'gold',
    minScore: 5000,
    maxScore: 14999,
    labelFa: 'طلایی',
    labelEn: 'Gold',
    colorClass: 'text-amber-200',
    bgClass: 'from-amber-600/90 via-yellow-500/85 to-amber-800/90',
    borderClass: 'border-amber-300/85',
    glowClass: 'shadow-[0_0_18px_rgba(251,191,36,0.35)]',
  },
  {
    id: 'diamond',
    minScore: 15000,
    maxScore: 39999,
    labelFa: 'الماس',
    labelEn: 'Diamond',
    colorClass: 'text-cyan-100',
    bgClass: 'from-cyan-600/90 via-sky-500/85 to-indigo-800/90',
    borderClass: 'border-cyan-300/90',
    glowClass: 'shadow-[0_0_20px_rgba(34,211,238,0.4)]',
  },
  {
    id: 'legendary',
    minScore: 40000,
    maxScore: null,
    labelFa: 'افسانه‌ای',
    labelEn: 'Legendary',
    colorClass: 'text-fuchsia-100',
    bgClass: 'from-fuchsia-700/90 via-purple-600/85 to-amber-600/85',
    borderClass: 'border-fuchsia-300/90',
    glowClass: 'shadow-[0_0_22px_rgba(232,121,249,0.45)]',
  },
];

export const CLAN_EMBLEMS: { id: ClanEmblemId; labelFa: string; labelEn: string }[] = [
  { id: 'shield', labelFa: 'سپر', labelEn: 'Shield' },
  { id: 'crown', labelFa: 'تاج', labelEn: 'Crown' },
  { id: 'flame', labelFa: 'شعله', labelEn: 'Flame' },
  { id: 'swords', labelFa: 'شمشیرها', labelEn: 'Swords' },
  { id: 'zap', labelFa: 'رعد', labelEn: 'Bolt' },
  { id: 'star', labelFa: 'ستاره', labelEn: 'Star' },
  { id: 'gem', labelFa: 'الماس', labelEn: 'Gem' },
  { id: 'rocket', labelFa: 'موشک', labelEn: 'Rocket' },
  { id: 'trophy', labelFa: 'جام', labelEn: 'Trophy' },
  { id: 'brain', labelFa: 'مغز', labelEn: 'Brain' },
  { id: 'target', labelFa: 'هدف', labelEn: 'Target' },
  { id: 'sparkles', labelFa: 'درخشش', labelEn: 'Sparkles' },
];

export const CLAN_BANNERS: {
  id: ClanBannerId;
  labelFa: string;
  labelEn: string;
  gradientClass: string;
  accentHex: string;
}[] = [
  {
    id: 'royal_purple',
    labelFa: 'بنفش سلطنتی',
    labelEn: 'Royal Purple',
    gradientClass: 'from-purple-700 via-indigo-700 to-violet-950',
    accentHex: '#a855f7',
  },
  {
    id: 'cyber_cyan',
    labelFa: 'آبی سایبری',
    labelEn: 'Cyber Cyan',
    gradientClass: 'from-cyan-600 via-blue-700 to-indigo-950',
    accentHex: '#22d3ee',
  },
  {
    id: 'solar_gold',
    labelFa: 'طلایی خورشیدی',
    labelEn: 'Solar Gold',
    gradientClass: 'from-amber-500 via-orange-600 to-rose-950',
    accentHex: '#fbbf24',
  },
  {
    id: 'emerald_fury',
    labelFa: 'زمردی',
    labelEn: 'Emerald',
    gradientClass: 'from-emerald-600 via-teal-700 to-slate-950',
    accentHex: '#34d399',
  },
  {
    id: 'crimson_blade',
    labelFa: 'سرخ آتشین',
    labelEn: 'Crimson Blade',
    gradientClass: 'from-rose-600 via-red-700 to-purple-950',
    accentHex: '#fb7185',
  },
  {
    id: 'cosmic_night',
    labelFa: 'شب کیهانی',
    labelEn: 'Cosmic Night',
    gradientClass: 'from-fuchsia-700 via-slate-800 to-cyan-950',
    accentHex: '#e879f9',
  },
];

export function getClanLeagueConfig(score: number): ClanLeagueConfig {
  const safe = Number.isFinite(score) ? Math.max(0, score) : 0;
  for (let i = CLAN_LEAGUES.length - 1; i >= 0; i--) {
    if (safe >= CLAN_LEAGUES[i].minScore) return CLAN_LEAGUES[i];
  }
  return CLAN_LEAGUES[0];
}

export function getClanLeagueById(id: ClanLeague): ClanLeagueConfig {
  return CLAN_LEAGUES.find((l) => l.id === id) || CLAN_LEAGUES[0];
}

export function getClanLevelInfo(xp: number): {
  level: number;
  currentXp: number;
  nextLevelXp: number;
  progressPct: number;
} {
  const safeXp = Number.isFinite(xp) ? Math.max(0, Math.floor(xp)) : 0;
  const level = Math.floor(Math.sqrt(safeXp / 200)) + 1;
  const currentLevelMin = (level - 1) * (level - 1) * 200;
  const nextLevelMin = level * level * 200;
  const span = Math.max(1, nextLevelMin - currentLevelMin);
  const progressPct = Math.min(100, Math.max(0, Math.round(((safeXp - currentLevelMin) / span) * 100)));
  return {
    level,
    currentXp: safeXp - currentLevelMin,
    nextLevelXp: span,
    progressPct,
  };
}

export function getClanBannerConfig(bannerId: ClanBannerId) {
  return CLAN_BANNERS.find((b) => b.id === bannerId) || CLAN_BANNERS[0];
}

export const CLAN_MAX_MEMBERS = 50;

export interface ClanCopy {
  title: string;
  subtitle: string;
  back: string;
  refresh: string;
  langToggle: string;
  signInRequiredTitle: string;
  signInRequiredDesc: string;
  signInBtn: string;
  // Tabs (not in clan)
  tabBrowse: string;
  tabCreate: string;
  tabInvite: string;
  tabRankings: string;
  tabWars: string;
  // Tabs (in clan)
  tabMembers: string;
  tabRequests: string;
  tabChat: string;
  tabSettings: string;
  // Stats & labels
  members: string;
  score: string;
  level: string;
  rank: string;
  league: string;
  allLeagues: string;
  xpToNext: string;
  inviteCode: string;
  inviteLink: string;
  copyCode: string;
  copyLink: string;
  copied: string;
  joinMode: string;
  joinModeOpen: string;
  joinModeApproval: string;
  // Roles
  roleLeader: string;
  roleManager: string;
  roleMember: string;
  // Browse
  searchPlaceholder: string;
  noClansFound: string;
  joinBtn: string;
  requestJoinBtn: string;
  requestSent: string;
  fullClan: string;
  // Create / Settings
  clanName: string;
  clanNamePlaceholder: string;
  clanDesc: string;
  clanDescPlaceholder: string;
  chooseEmblem: string;
  chooseBanner: string;
  createClanBtn: string;
  saveSettingsBtn: string;
  settingsSaved: string;
  // Invite
  enterInviteCode: string;
  invitePlaceholder: string;
  joinByCodeBtn: string;
  inviteHint: string;
  // Members & Management
  contributed: string;
  promoteManager: string;
  demoteMember: string;
  kickMember: string;
  banMember: string;
  unbanMember: string;
  transferLeader: string;
  leaveClan: string;
  disbandClan: string;
  transferFirstWarning: string;
  confirmKickTitle: string;
  confirmBanTitle: string;
  confirmTransferTitle: string;
  confirmLeaveTitle: string;
  confirmDisbandTitle: string;
  confirmAction: string;
  cancel: string;
  // Requests & Moderation
  pendingRequests: string;
  noPendingRequests: string;
  approve: string;
  reject: string;
  bannedUsers: string;
  noBannedUsers: string;
  reportedMessages: string;
  noReportedMessages: string;
  dismissReport: string;
  deleteReportedMsg: string;
  reportedBy: string;
  reason: string;
  // Chat
  chatPlaceholder: string;
  send: string;
  noMessages: string;
  reportMsg: string;
  reportModalTitle: string;
  reportReasonPlaceholder: string;
  submitReport: string;
  reportSubmitted: string;
  muteUser: string;
  unmuteUser: string;
  mutedBadge: string;
  liveConnected: string;
  liveConnecting: string;
  msgDeleted: string;
  // Wars
  activeWars: string;
  pendingWarChallenges: string;
  pastWars: string;
  noWars: string;
  challengeClan: string;
  selectOpponent: string;
  durationHours: string;
  startWarBtn: string;
  acceptWar: string;
  warStatusPending: string;
  warStatusActive: string;
  warStatusFinished: string;
  warWinner: string;
  warDraw: string;
  warBonusNote: string;
  warVs: string;
  warEndsAt: string;
  warNoOpponentClans: string;
  // Rankings
  globalLeaderboardTitle: string;
  noRankings: string;
  // Generic messages
  loading: string;
  errorGeneric: string;
  you: string;
  ownerTag: string;
}

export const CLAN_I18N: Record<ClanLanguage, ClanCopy> = {
  fa: {
    title: 'اتحادها',
    subtitle: 'اتحاد بساز، با هم‌بازی‌ها رقابت کن و به لیگ افسانه‌ای برس',
    back: 'بازگشت',
    refresh: 'به‌روزرسانی',
    langToggle: 'EN',
    signInRequiredTitle: 'ورود به حساب لازم است',
    signInRequiredDesc:
      'برای ساخت اتحاد، عضویت، چت گروهی و شرکت در مسابقات بین اتحادی، لطفاً ابتدا وارد حساب کاربری خود شوی.',
    signInBtn: 'ورود / ثبت‌نام',
    tabBrowse: 'جستجو',
    tabCreate: 'ساخت اتحاد',
    tabInvite: 'کد دعوت',
    tabRankings: 'رتبه‌بندی',
    tabWars: 'مسابقات',
    tabMembers: 'اعضا',
    tabRequests: 'مدیریت',
    tabChat: 'چت',
    tabSettings: 'تنظیمات',
    members: 'اعضا',
    score: 'امتیاز',
    level: 'سطح',
    rank: 'رتبه',
    league: 'لیگ',
    allLeagues: 'همه لیگ‌ها',
    xpToNext: 'XP تا سطح بعد',
    inviteCode: 'کد دعوت',
    inviteLink: 'لینک دعوت',
    copyCode: 'کپی کد',
    copyLink: 'کپی لینک',
    copied: 'کپی شد!',
    joinMode: 'نحوه عضویت',
    joinModeOpen: 'آزاد (عضویت فوری)',
    joinModeApproval: 'نیازمند تأیید مدیر',
    roleLeader: 'رهبر',
    roleManager: 'مدیر',
    roleMember: 'عضو',
    searchPlaceholder: 'جستجوی نام اتحاد...',
    noClansFound: 'هنوز اتحادی یافت نشد. اولین اتحاد را بساز!',
    joinBtn: 'عضویت',
    requestJoinBtn: 'درخواست عضویت',
    requestSent: 'درخواست ارسال شد',
    fullClan: 'تکمیل',
    clanName: 'نام اتحاد',
    clanNamePlaceholder: 'مثلاً: شوالیه‌های هوش',
    clanDesc: 'توضیحات اتحاد',
    clanDescPlaceholder: 'هدف و قوانین کوتاه اتحاد را بنویس...',
    chooseEmblem: 'انتخاب لوگو',
    chooseBanner: 'انتخاب پس‌زمینه',
    createClanBtn: 'ساخت اتحاد جدید',
    saveSettingsBtn: 'ذخیره تغییرات',
    settingsSaved: 'تنظیمات اتحاد ذخیره شد.',
    enterInviteCode: 'ورود با کد دعوت اختصاصی',
    invitePlaceholder: 'مثال: CLN-AB12CD',
    joinByCodeBtn: 'عضویت با کد',
    inviteHint: 'کد یا لینک دعوت را از رهبر یا مدیر اتحاد دریافت کن.',
    contributed: 'مشارکت',
    promoteManager: 'ارتقا به مدیر',
    demoteMember: 'تنزل به عضو',
    kickMember: 'اخراج',
    banMember: 'مسدودسازی',
    unbanMember: 'رفع مسدودیت',
    transferLeader: 'انتقال رهبری',
    leaveClan: 'خروج از اتحاد',
    disbandClan: 'انحلال اتحاد',
    transferFirstWarning: 'قبل از خروج باید رهبری را به یکی از اعضا منتقل کنی.',
    confirmKickTitle: 'اخراج این عضو از اتحاد؟',
    confirmBanTitle: 'مسدود کردن این کاربر از اتحاد و چت؟',
    confirmTransferTitle: 'انتقال رهبری اتحاد به این عضو؟',
    confirmLeaveTitle: 'از این اتحاد خارج می‌شوی؟',
    confirmDisbandTitle: 'تنها عضو هستی. با خروج، اتحاد حذف می‌شود. ادامه؟',
    confirmAction: 'تأیید',
    cancel: 'انصراف',
    pendingRequests: 'درخواست‌های عضویت',
    noPendingRequests: 'درخواست معلقی وجود ندارد.',
    approve: 'تأیید',
    reject: 'رد',
    bannedUsers: 'کاربران مسدودشده',
    noBannedUsers: 'کاربر مسدودی وجود ندارد.',
    reportedMessages: 'پیام‌های گزارش‌شده',
    noReportedMessages: 'گزارش فعالی ثبت نشده است.',
    dismissReport: 'بستن گزارش',
    deleteReportedMsg: 'حذف پیام',
    reportedBy: 'گزارش‌دهنده',
    reason: 'دلیل',
    chatPlaceholder: 'پیامی برای اعضای اتحاد بنویس...',
    send: 'ارسال',
    noMessages: 'هنوز پیامی ارسال نشده. گفتگو را شروع کن!',
    reportMsg: 'گزارش پیام',
    reportModalTitle: 'گزارش پیام نامناسب',
    reportReasonPlaceholder: 'دلیل گزارش (مثلاً توهین یا اسپم)...',
    submitReport: 'ثبت گزارش',
    reportSubmitted: 'گزارش برای مدیران اتحاد ارسال شد.',
    muteUser: 'بی‌صدا کردن',
    unmuteUser: 'لغو بی‌صدا',
    mutedBadge: 'بی‌صدا',
    liveConnected: 'چت زنده',
    liveConnecting: 'در حال اتصال...',
    msgDeleted: 'این پیام توسط مدیر حذف شد.',
    activeWars: 'مسابقات فعال',
    pendingWarChallenges: 'چالش‌های در انتظار تأیید',
    pastWars: 'تاریخچه مسابقات',
    noWars: 'هنوز مسابقه گروهی ثبت نشده است.',
    challengeClan: 'دعوت به مسابقه گروهی',
    selectOpponent: 'انتخاب اتحاد حریف',
    durationHours: 'مدت مسابقه',
    startWarBtn: 'ارسال چالش مسابقه',
    acceptWar: 'قبول چالش',
    warStatusPending: 'در انتظار تأیید',
    warStatusActive: 'در حال برگزاری',
    warStatusFinished: 'پایان‌یافته',
    warWinner: 'برنده',
    warDraw: 'مساوی',
    warBonusNote: 'برنده +۳۰۰ امتیاز و +۴۰۰ XP اتحاد دریافت می‌کند!',
    warVs: 'در برابر',
    warEndsAt: 'پایان',
    warNoOpponentClans: 'اتحاد دیگری برای دعوت به مسابقه یافت نشد.',
    globalLeaderboardTitle: 'رتبه‌بندی جهانی اتحادها',
    noRankings: 'هنوز اتحادی در جدول جهانی ثبت نشده است.',
    loading: 'در حال بارگذاری...',
    errorGeneric: 'عملیات انجام نشد. دوباره تلاش کن.',
    you: 'شما',
    ownerTag: 'مالک بازی',
  },
  en: {
    title: 'Clans',
    subtitle: 'Create a clan, battle together, and climb to Legendary league',
    back: 'Back',
    refresh: 'Refresh',
    langToggle: 'فارسی',
    signInRequiredTitle: 'Sign In Required',
    signInRequiredDesc:
      'Please sign in to create or join a clan, use live clan chat, and participate in clan wars.',
    signInBtn: 'Sign In / Sign Up',
    tabBrowse: 'Browse',
    tabCreate: 'Create',
    tabInvite: 'Invite Code',
    tabRankings: 'Rankings',
    tabWars: 'Wars',
    tabMembers: 'Members',
    tabRequests: 'Manage',
    tabChat: 'Chat',
    tabSettings: 'Settings',
    members: 'Members',
    score: 'Score',
    level: 'Level',
    rank: 'Rank',
    league: 'League',
    allLeagues: 'All Leagues',
    xpToNext: 'XP to next level',
    inviteCode: 'Invite Code',
    inviteLink: 'Invite Link',
    copyCode: 'Copy Code',
    copyLink: 'Copy Link',
    copied: 'Copied!',
    joinMode: 'Join Mode',
    joinModeOpen: 'Open (Instant Join)',
    joinModeApproval: 'Approval Required',
    roleLeader: 'Leader',
    roleManager: 'Manager',
    roleMember: 'Member',
    searchPlaceholder: 'Search clan name...',
    noClansFound: 'No clans found yet. Create the first one!',
    joinBtn: 'Join',
    requestJoinBtn: 'Request to Join',
    requestSent: 'Request Sent',
    fullClan: 'Full',
    clanName: 'Clan Name',
    clanNamePlaceholder: 'e.g. Quiz Knights',
    clanDesc: 'Description',
    clanDescPlaceholder: 'Short clan goals and rules...',
    chooseEmblem: 'Choose Emblem',
    chooseBanner: 'Choose Banner',
    createClanBtn: 'Create Clan',
    saveSettingsBtn: 'Save Settings',
    settingsSaved: 'Clan settings saved.',
    enterInviteCode: 'Join with Invite Code',
    invitePlaceholder: 'e.g. CLN-AB12CD',
    joinByCodeBtn: 'Join with Code',
    inviteHint: 'Ask a clan leader or manager for the invite code or link.',
    contributed: 'Contribution',
    promoteManager: 'Make Manager',
    demoteMember: 'Demote',
    kickMember: 'Kick',
    banMember: 'Ban',
    unbanMember: 'Unban',
    transferLeader: 'Transfer Lead',
    leaveClan: 'Leave Clan',
    disbandClan: 'Disband Clan',
    transferFirstWarning: 'Transfer leadership to another member before leaving.',
    confirmKickTitle: 'Kick this member from the clan?',
    confirmBanTitle: 'Ban this user from the clan and chat?',
    confirmTransferTitle: 'Transfer clan leadership to this member?',
    confirmLeaveTitle: 'Leave this clan?',
    confirmDisbandTitle: 'You are the last member. Leaving deletes the clan. Continue?',
    confirmAction: 'Confirm',
    cancel: 'Cancel',
    pendingRequests: 'Join Requests',
    noPendingRequests: 'No pending requests.',
    approve: 'Approve',
    reject: 'Reject',
    bannedUsers: 'Banned Users',
    noBannedUsers: 'No banned users.',
    reportedMessages: 'Reported Messages',
    noReportedMessages: 'No active reports.',
    dismissReport: 'Dismiss',
    deleteReportedMsg: 'Delete Msg',
    reportedBy: 'Reported by',
    reason: 'Reason',
    chatPlaceholder: 'Write a message to your clan...',
    send: 'Send',
    noMessages: 'No messages yet. Start the conversation!',
    reportMsg: 'Report',
    reportModalTitle: 'Report Message',
    reportReasonPlaceholder: 'Reason (e.g. abuse or spam)...',
    submitReport: 'Submit Report',
    reportSubmitted: 'Report sent to clan managers.',
    muteUser: 'Mute',
    unmuteUser: 'Unmute',
    mutedBadge: 'Muted',
    liveConnected: 'Live',
    liveConnecting: 'Connecting...',
    msgDeleted: 'This message was deleted by a moderator.',
    activeWars: 'Active Wars',
    pendingWarChallenges: 'Pending Challenges',
    pastWars: 'Past Wars',
    noWars: 'No clan wars recorded yet.',
    challengeClan: 'Challenge a Clan',
    selectOpponent: 'Select Opponent Clan',
    durationHours: 'Duration',
    startWarBtn: 'Send War Challenge',
    acceptWar: 'Accept Challenge',
    warStatusPending: 'Pending',
    warStatusActive: 'Active',
    warStatusFinished: 'Finished',
    warWinner: 'Winner',
    warDraw: 'Draw',
    warBonusNote: 'Winner earns +300 clan score & +400 clan XP!',
    warVs: 'vs',
    warEndsAt: 'Ends',
    warNoOpponentClans: 'No other clans available to challenge.',
    globalLeaderboardTitle: 'Global Clan Rankings',
    noRankings: 'No clans on the global leaderboard yet.',
    loading: 'Loading...',
    errorGeneric: 'Action failed. Please try again.',
    you: 'You',
    ownerTag: 'Game Owner',
  },
};
