import React, { useEffect, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  ArrowRight,
  Award,
  Camera,
  Check,
  CheckCircle2,
  Cloud,
  Coins,
  Crown,
  Flame,
  Headphones,
  Infinity as InfinityIcon,
  Loader2,
  LogIn,
  LogOut,
  Pencil,
  Shield,
  ShieldCheck,
  ShoppingBag,
  Star,
  Trash2,
  Trophy,
} from 'lucide-react';
import { DIFFICULTY_MAP, getCategoryTitle } from '../../data/categories';
import { BADGE_LABELS, FRAME_CLASSES } from '../../data/shopCatalog';
import { PlayerProgress } from '../../types/game';
import {
  AvatarPayload,
  formatAvatarSizeKb,
  isSafeAvatarDataUrl,
  validateAvatarFile,
} from '../../utils/avatar';
import { formatFaNumber, formatPersianDate, getLevelInfo, toFa } from '../../utils/persian';
import { AvatarCropModal } from '../AvatarCropModal';
import { QuizzyMascot } from '../QuizzyMascot';
import { VerifiedBadge } from '../VerifiedBadge';
import { OwnerBadge, VipBadge } from '../VipBadge';
import { useI18n } from '../../i18n/I18nContext';

interface ProfileScreenProps {
  playerName: string;
  progress: PlayerProgress;
  user: User | null;
  isOwnerVerified: boolean;
  isVipActive?: boolean;
  ownerNeedsVerification?: boolean;
  unreadRepliesCount?: number;
  syncStatus: 'idle' | 'syncing' | 'synced' | 'error';
  avatarDataUrl?: string | null;
  avatarSyncing?: boolean;
  onSaveAvatar?: (avatar: AvatarPayload) => Promise<void> | void;
  onRemoveAvatar?: () => Promise<void> | void;
  onChangeName: (name: string) => void;
  onOpenAuth: () => void;
  onOpenSupport: () => void;
  onOpenOwnerPanel: () => void;
  onOpenVip?: () => void;
  onOpenClans?: () => void;
  onSignOut: () => void;
  onOpenShop: () => void;
  onOpenAchievements: () => void;
  onBack: () => void;
}

export function ProfileScreen({
  playerName,
  progress,
  user,
  isOwnerVerified,
  isVipActive = false,
  ownerNeedsVerification = false,
  unreadRepliesCount = 0,
  syncStatus,
  avatarDataUrl = null,
  avatarSyncing = false,
  onSaveAvatar,
  onRemoveAvatar,
  onChangeName,
  onOpenAuth,
  onOpenSupport,
  onOpenOwnerPanel,
  onOpenVip,
  onOpenClans,
  onSignOut,
  onOpenShop,
  onOpenAchievements,
  onBack,
}: ProfileScreenProps) {
  const { ui } = useI18n();
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(playerName);
  const [selectedImageSrc, setSelectedImageSrc] = useState<string | null>(null);
  const [imgLoadFailed, setImgLoadFailed] = useState(false);
  const [avatarNotice, setAvatarNotice] = useState<{
    kind: 'ok' | 'error';
    text: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setImgLoadFailed(false);
  }, [avatarDataUrl]);

  useEffect(() => {
    return () => {
      if (selectedImageSrc && selectedImageSrc.startsWith('blob:')) {
        URL.revokeObjectURL(selectedImageSrc);
      }
    };
  }, [selectedImageSrc]);

  const hasValidAvatar = Boolean(avatarDataUrl && isSafeAvatarDataUrl(avatarDataUrl) && !imgLoadFailed);

  const closeCropModal = () => {
    setSelectedImageSrc((prev) => {
      if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
      return null;
    });
  };

  const handleOpenGallery = () => {
    setAvatarNotice(null);
    if (!fileInputRef.current) return;
    // Reset value so picking the same image again still triggers onChange
    fileInputRef.current.value = '';
    try {
      fileInputRef.current.click();
    } catch {
      setAvatarNotice({
        kind: 'error',
        text: 'باز کردن گالری تصاویر در این دستگاه ممکن نشد. دسترسی فایل‌ها را بررسی کن.',
      });
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) {
      // User cancelled the picker — no error message needed
      return;
    }
    const validationErr = validateAvatarFile(file);
    if (validationErr) {
      setAvatarNotice({ kind: 'error', text: validationErr });
      return;
    }
    try {
      const objectUrl = URL.createObjectURL(file);
      setAvatarNotice(null);
      setSelectedImageSrc(objectUrl);
    } catch {
      setAvatarNotice({
        kind: 'error',
        text: 'خواندن فایل تصویر انجام نشد. لطفاً دسترسی گالری یا عکس دیگری را امتحان کن.',
      });
    }
  };

  const handleConfirmCrop = async (optimized: AvatarPayload) => {
    if (!onSaveAvatar) {
      closeCropModal();
      return;
    }
    try {
      await onSaveAvatar(optimized);
      closeCropModal();
      const sizeText = formatAvatarSizeKb(optimized.sizeBytes);
      setAvatarNotice({
        kind: 'ok',
        text: user
          ? `عکس پروفایل ذخیره و در فضای ابری همگام شد (${sizeText}).`
          : `عکس پروفایل روی این دستگاه ذخیره شد (${sizeText}). برای همگام‌سازی بین دستگاه‌ها وارد حساب شو.`,
      });
    } catch (err) {
      closeCropModal();
      const rawMsg = err instanceof Error ? err.message : '';
      const friendlyMsg =
        rawMsg && !rawMsg.trim().startsWith('{') && /[\u0600-\u06FF]/.test(rawMsg)
          ? rawMsg
          : 'ذخیره عکس پروفایل در فضای ابری انجام نشد. اتصال اینترنت را بررسی کن و دوباره تلاش کن.';
      setAvatarNotice({
        kind: 'error',
        text: friendlyMsg,
      });
    }
  };

  const handleRemovePhoto = async () => {
    if (!onRemoveAvatar) return;
    setAvatarNotice(null);
    try {
      await onRemoveAvatar();
      setAvatarNotice({
        kind: 'ok',
        text: 'عکس پروفایل حذف شد و تصویر پیش‌فرض کوئیزی بازگردانی شد.',
      });
    } catch {
      setAvatarNotice({
        kind: 'error',
        text: 'حذف عکس پروفایل در فضای ابری ناموفق بود. دوباره تلاش کن.',
      });
    }
  };

  const levelInfo = getLevelInfo(progress.xp);
  const accuracy =
    progress.totalAnswered > 0
      ? Math.round((progress.totalCorrect / progress.totalAnswered) * 100)
      : 0;
  const frameClass = FRAME_CLASSES[progress.equipped.frame] ?? FRAME_CLASSES.frame_default;
  const activeBadge = BADGE_LABELS[progress.equipped.badge] ?? 'کاوشگر';

  const saveName = () => {
    const cleaned = draftName.trim();
    if (cleaned) onChangeName(cleaned);
    setEditing(false);
  };

  return (
    <div className="animate-screen-enter flex min-h-dvh w-full flex-col px-4 py-4 sm:px-6 max-w-2xl mx-auto pb-24">
      <header className="flex items-center justify-between gap-3 mb-4">
        <button
          type="button"
          onClick={onBack}
          aria-label={ui.back}
          className="btn-3d btn-3d-purple flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl"
        >
          <ArrowRight className="h-6 w-6" />
        </button>

        <h2 className="text-2xl sm:text-3xl font-black text-amber-300 drop-shadow-[0_3px_0_rgba(59,7,100,0.9)]">
          پروفایل من
        </h2>

        <button
          type="button"
          onClick={onOpenShop}
          aria-label={ui.shopTitle}
          className="btn-3d btn-3d-cyan flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl"
        >
          <ShoppingBag className="h-5 w-5" />
        </button>
      </header>

      {/* Main Profile Card */}
      <section className="glass-stage rounded-3xl p-5 mb-4 text-center">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          aria-label="انتخاب عکس پروفایل از گالری"
          className="hidden"
        />

        <div className="relative mx-auto mb-3 h-32 w-32">
          <button
            type="button"
            onClick={handleOpenGallery}
            disabled={avatarSyncing}
            aria-label="تغییر عکس پروفایل"
            className={`group relative flex h-32 w-32 items-center justify-center overflow-hidden rounded-full border-4 bg-indigo-950/80 transition-transform active:scale-95 disabled:opacity-70 ${frameClass}`}
          >
            {hasValidAvatar ? (
              <img
                src={avatarDataUrl!}
                alt="عکس پروفایل"
                onError={() => setImgLoadFailed(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <QuizzyMascot mood="happy" size="md" equipped={progress.equipped} />
            )}
            <span className="pointer-events-none absolute inset-0 rounded-full bg-indigo-950/0 transition-colors group-hover:bg-indigo-950/25" />
          </button>

          <button
            type="button"
            onClick={handleOpenGallery}
            disabled={avatarSyncing}
            aria-label="باز کردن گالری تصاویر"
            className="btn-3d btn-3d-gold absolute -bottom-1 -left-1 flex h-10 w-10 items-center justify-center rounded-full border-2 border-indigo-950 shadow-lg disabled:opacity-70"
          >
            {avatarSyncing ? (
              <Loader2 className="h-4 w-4 animate-spin text-amber-950" />
            ) : (
              <Camera className="h-4 w-4 text-amber-950" />
            )}
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2 mb-3">
          <button
            type="button"
            onClick={handleOpenGallery}
            disabled={avatarSyncing}
            className="btn-3d btn-3d-cyan inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-2xl px-3.5 text-xs font-black disabled:opacity-60"
          >
            {avatarSyncing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Camera className="h-4 w-4" />
            )}
            <span>تغییر عکس پروفایل</span>
          </button>

          {hasValidAvatar && (
            <button
              type="button"
              onClick={handleRemovePhoto}
              disabled={avatarSyncing}
              className="btn-3d btn-3d-red inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-2xl px-3 text-xs font-black disabled:opacity-60"
            >
              <Trash2 className="h-4 w-4" />
              <span>حذف عکس</span>
            </button>
          )}
        </div>

        {avatarNotice && (
          <div
            role="status"
            className={`mx-auto mb-3 max-w-sm rounded-2xl border px-3 py-2 text-xs font-bold leading-relaxed ${
              avatarNotice.kind === 'ok'
                ? 'border-emerald-300/50 bg-emerald-500/20 text-emerald-100'
                : 'border-rose-300/50 bg-rose-500/20 text-rose-100'
            }`}
          >
            {avatarNotice.text}
          </div>
        )}

        <div className="flex items-center justify-center gap-2 mb-1">
          {editing ? (
            <div className="flex items-center gap-2">
              <input
                type="text"
                maxLength={18}
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                className="min-h-[42px] rounded-xl border-2 border-cyan-300 bg-indigo-950 px-3 text-base font-bold text-white focus:outline-none"
              />
              <button
                type="button"
                onClick={saveName}
                className="btn-3d btn-3d-green flex h-10 w-10 items-center justify-center rounded-xl"
              >
                <Check className="h-5 w-5" />
              </button>
            </div>
          ) : (
            <>
              <h3 className="text-2xl font-black text-white inline-flex items-center gap-1.5 flex-wrap justify-center">
                <span>{playerName}</span>
                {isOwnerVerified ? (
                  <>
                    <OwnerBadge size="xs" />
                    <VerifiedBadge size="md" />
                  </>
                ) : isVipActive ? (
                  <VipBadge size="xs" />
                ) : null}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setDraftName(playerName);
                  setEditing(true);
                }}
                aria-label="ویرایش نام"
                className="rounded-xl bg-white/15 p-1.5 text-cyan-200 hover:bg-white/25"
              >
                <Pencil className="h-4 w-4" />
              </button>
            </>
          )}
        </div>

        <div className="text-xs font-extrabold text-amber-300 mb-3">
          سطح {toFa(levelInfo.level)} · {levelInfo.title} · نشان {activeBadge}
        </div>

        <div className="max-w-xs mx-auto">
          <div className="flex justify-between text-xs font-bold text-cyan-200 mb-1 tabular-nums">
            <span>پیشرفت سطح</span>
            <span>{formatFaNumber(levelInfo.currentLevelXp)} / {formatFaNumber(levelInfo.nextLevelXp)} XP</span>
          </div>
          <div className="h-3 w-full overflow-hidden rounded-full bg-indigo-950/85 border border-cyan-300/35">
            <div
              className="h-full rounded-full bg-gradient-to-l from-yellow-300 via-cyan-300 to-purple-400"
              style={{ width: `${Math.max(5, levelInfo.progressPercent)}%` }}
            />
          </div>
        </div>
      </section>

      {/* Account & Cloud Sync Card */}
      <section className="glass-stage rounded-3xl p-4 mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border-2 ${
              user
                ? 'bg-emerald-500/20 border-emerald-300/60 text-emerald-200'
                : 'bg-indigo-950/90 border-violet-300/40 text-cyan-200'
            }`}
          >
            <Cloud className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            {user ? (
              <>
                <div className="text-sm font-black text-white flex items-center gap-1.5">
                  <span className="truncate">حساب ابری متصل</span>
                  {user.emailVerified && (
                    <CheckCircle2 className="h-4 w-4 text-emerald-300 shrink-0" />
                  )}
                </div>
                <div className="text-[11px] font-bold text-cyan-200 truncate" dir="ltr">
                  {user.email}
                </div>
                <div className="text-[11px] text-indigo-200/85">
                  {syncStatus === 'syncing'
                    ? 'در حال ذخیره ابری...'
                    : syncStatus === 'error'
                      ? 'خطا در همگام‌سازی'
                      : user.emailVerified
                        ? 'ایمیل تأیید شده · همگام'
                        : 'ایمیل هنوز تأیید نشده'}
                </div>
              </>
            ) : (
              <>
                <div className="text-sm font-black text-white">حالت مهمان</div>
                <div className="text-xs text-indigo-200/90">
                  برای حفظ پیشرفت روی همه گوشی‌ها وارد حساب شو.
                </div>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {user ? (
            <>
              <button
                type="button"
                onClick={onOpenAuth}
                className="btn-3d btn-3d-cyan min-h-[42px] rounded-2xl px-3 text-xs font-black"
              >
                مدیریت حساب
              </button>
              <button
                type="button"
                onClick={onSignOut}
                aria-label="خروج"
                className="btn-3d btn-3d-red flex h-[42px] w-[42px] items-center justify-center rounded-2xl"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="btn-3d btn-3d-gold flex min-h-[42px] items-center gap-1.5 rounded-2xl px-3.5 text-xs font-black"
            >
              <LogIn className="h-4 w-4" />
              <span>ورود / ثبت‌نام</span>
            </button>
          )}
        </div>
      </section>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-4">
        {[
          {
            label: 'موجودی سکه',
            val: isOwnerVerified ? '∞ نامحدود' : formatFaNumber(progress.coins),
            Icon: isOwnerVerified ? InfinityIcon : Coins,
            color: 'text-amber-300',
          },
          { label: 'بهترین رکورد', val: formatFaNumber(progress.highScore), Icon: Trophy, color: 'text-yellow-300' },
          { label: 'تعداد مسابقات', val: toFa(progress.totalGames), Icon: Shield, color: 'text-cyan-300' },
          { label: 'پاسخ صحیح', val: toFa(progress.totalCorrect), Icon: Star, color: 'text-emerald-300' },
          { label: 'درصد موفقیت', val: `${toFa(accuracy)}٪`, Icon: Award, color: 'text-violet-300' },
          { label: 'بیشترین زنجیره', val: toFa(progress.bestStreak), Icon: Flame, color: 'text-orange-300' },
        ].map((st) => (
          <div key={st.label} className="rounded-2xl bg-indigo-950/75 border border-violet-300/30 p-3.5 text-center">
            <st.Icon className={`h-5 w-5 mx-auto mb-1 ${st.color}`} />
            <div className="text-xl font-black text-white tabular-nums">{st.val}</div>
            <div className="text-[11px] font-bold text-indigo-200">{st.label}</div>
          </div>
        ))}
      </div>

      {onOpenVip && (
        <button
          type="button"
          onClick={onOpenVip}
          className="mb-3 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-amber-300/80 bg-gradient-to-l from-neutral-950 via-purple-900 to-neutral-950 text-amber-200 text-sm font-black shadow-[0_0_24px_rgba(251,191,36,0.28)] active:scale-[0.99] transition-transform"
        >
          <Crown className="h-5 w-5 text-amber-300" />
          <span>
            {isOwnerVerified
              ? 'اشتراک VIP دائمی مالک (فعال)'
              : isVipActive
                ? 'مدیریت اشتراک ویژه VIP و تحلیل عملکرد'
                : 'ارتقا به اشتراک ویژه VIP (۴۰٬۰۰۰ تومان)'}
          </span>
        </button>
      )}

      {onOpenClans && (
        <button
          type="button"
          onClick={onOpenClans}
          className="btn-3d btn-3d-blue mb-3 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl text-sm font-black"
        >
          <Shield className="h-5 w-5 text-amber-300" />
          <span>اتحاد من و رتبه‌بندی اتحادها (Clans)</span>
        </button>
      )}

      {/* Action Buttons */}
      <div className="grid grid-cols-2 gap-3 mb-3">
        <button
          type="button"
          onClick={onOpenShop}
          className="btn-3d btn-3d-gold flex min-h-[50px] items-center justify-center gap-2 rounded-2xl text-sm font-black"
        >
          <ShoppingBag className="h-5 w-5" />
          <span>شخصی‌سازی کوئیزی</span>
        </button>
        <button
          type="button"
          onClick={onOpenAchievements}
          className="btn-3d btn-3d-cyan flex min-h-[50px] items-center justify-center gap-2 rounded-2xl text-sm font-black"
        >
          <Award className="h-5 w-5" />
          <span>دستاوردها ({toFa(progress.claimedAchievements.length)})</span>
        </button>
      </div>

      <div className={`grid gap-3 mb-5 ${isOwnerVerified || ownerNeedsVerification ? 'grid-cols-2' : 'grid-cols-1'}`}>
        <button
          type="button"
          onClick={onOpenSupport}
          className="btn-3d btn-3d-blue relative flex min-h-[48px] items-center justify-center gap-2 rounded-2xl text-sm font-black"
        >
          <Headphones className="h-4 w-4" />
          <span>پشتیبانی</span>
          {unreadRepliesCount > 0 && (
            <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-rose-500 px-1.5 text-[10px] font-black text-white shadow">
              {toFa(unreadRepliesCount)}
            </span>
          )}
        </button>
        {isOwnerVerified && (
          <button
            type="button"
            onClick={onOpenOwnerPanel}
            className="btn-3d btn-3d-gold flex min-h-[48px] items-center justify-center gap-2 rounded-2xl text-sm font-black"
          >
            <ShieldCheck className="h-4 w-4 text-sky-900" />
            <span>مدیریت پشتیبانی</span>
          </button>
        )}
        {!isOwnerVerified && ownerNeedsVerification && (
          <button
            type="button"
            onClick={onOpenOwnerPanel}
            className="btn-3d btn-3d-gold flex min-h-[48px] items-center justify-center gap-2 rounded-2xl text-xs font-black"
          >
            <ShieldCheck className="h-4 w-4 text-amber-950" />
            <span>تأیید ایمیل مالک</span>
          </button>
        )}
      </div>

      {/* Recent History */}
      <section>
        <h3 className="text-sm font-extrabold text-cyan-200 mb-2.5">آخرین مسابقات</h3>
        {progress.history.length === 0 ? (
          <div className="glass-stage rounded-2xl p-6 text-center text-sm text-indigo-200">
            هنوز مسابقه‌ای ثبت نشده است.
          </div>
        ) : (
          <div className="space-y-2">
            {progress.history.slice(0, 8).map((rec) => (
              <div
                key={rec.id}
                className="flex items-center justify-between gap-2 rounded-2xl bg-indigo-950/75 border border-violet-300/25 p-3"
              >
                <div className="min-w-0">
                  <div className="text-sm font-extrabold text-white truncate">
                    {getCategoryTitle(rec.category)} · {DIFFICULTY_MAP[rec.difficulty].title}
                  </div>
                  <div className="text-xs text-indigo-200/80 tabular-nums">
                    {toFa(rec.correctCount)} از {toFa(rec.totalQuestions)} درست · {formatPersianDate(rec.date)}
                  </div>
                </div>
                <div className="text-base font-black text-amber-300 tabular-nums shrink-0">
                  {formatFaNumber(rec.score)}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {selectedImageSrc && (
        <AvatarCropModal
          imageSrc={selectedImageSrc}
          frameClass={frameClass}
          saving={avatarSyncing}
          onCancel={closeCropModal}
          onConfirm={handleConfirmCrop}
        />
      )}
    </div>
  );
}
