import { useI18n } from '../../i18n/I18nContext';
import { useState } from 'react';
import { User as FirebaseUser } from 'firebase/auth';
import {
  ArrowRight,
  Cloud,
  Crown,
  Eye,
  Globe2,
  Headphones,
  HelpCircle,
  MapPin,
  Music,
  Palette,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Trash2,
  User,
  Volume2,
} from 'lucide-react';
import { APP_THEMES } from '../../data/themes';
import { COUNTRIES, SUPPORTED_LANGUAGES, getUiStrings } from '../../i18n';
import { AppLanguage, AppThemeId, EquippedCosmetics, GameSettings } from '../../types/game';
import { soundEngine } from '../../utils/audio';
import { resetGuideBotPrefs } from '../../utils/guideBotPrefs';
import { toFa } from '../../utils/persian';
import { ConfirmModal } from '../ConfirmModal';
import { QuizzyMascot } from '../QuizzyMascot';

interface SettingsScreenProps {
  settings: GameSettings;
  user: FirebaseUser | null;
  isOwnerVerified: boolean;
  isVipActive?: boolean;
  ownerNeedsVerification?: boolean;
  unreadRepliesCount?: number;
  equipped?: Partial<EquippedCosmetics>;
  guideBotHidden?: boolean;
  onSetGuideBotHidden?: (hidden: boolean) => void;
  onUpdateSettings: (next: GameSettings) => void;
  onOpenAuth: () => void;
  onOpenVip: () => void;
  onOpenHelp: () => void;
  onOpenSupport: () => void;
  onOpenOwnerPanel: () => void;
  onOpenAppearance: () => void;
  onResetAllData: () => void;
  onBack: () => void;
}

export function SettingsScreen({
  settings,
  user,
  isOwnerVerified,
  isVipActive = false,
  ownerNeedsVerification = false,
  unreadRepliesCount = 0,
  equipped,
  guideBotHidden = false,
  onSetGuideBotHidden,
  onUpdateSettings,
  onOpenAuth,
  onOpenVip,
  onOpenHelp,
  onOpenSupport,
  onOpenOwnerPanel,
  onOpenAppearance,
  onResetAllData,
  onBack,
}: SettingsScreenProps) {
  const { ui } = useI18n();
  const [confirmOpen, setConfirmOpen] = useState(false);

  const update = (patch: Partial<GameSettings>) => {
    const next = { ...settings, ...patch };
    onUpdateSettings(next);
  };

  return (
    <div className="animate-screen-enter flex min-h-dvh w-full flex-col px-4 py-4 sm:px-6 max-w-md md:max-w-lg mx-auto">
      {/* Header */}
      <header className="flex items-center justify-between gap-3 mb-5">
        <button
          type="button"
          onClick={onBack}
          aria-label={ui.back}
          className="btn-3d btn-3d-purple flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl"
        >
          <ArrowRight className="h-6 w-6" />
        </button>

        <h2 className="text-2xl sm:text-3xl font-black text-amber-300 drop-shadow-[0_3px_0_rgba(59,7,100,0.9)]">
          {ui.settingsTitle}
        </h2>

        <div className="w-12 shrink-0" />
      </header>

      <div className="flex flex-col gap-4 pb-8">
        {/* Player Name */}
        <section className="glass-stage rounded-3xl p-4 sm:p-5">
          <label
            htmlFor="player-name-input"
            className="flex items-center gap-2 text-sm font-extrabold text-cyan-200 mb-2.5"
          >
            <User className="h-4 w-4" />
            <span>نام بازیکن</span>
          </label>
          <input
            id="player-name-input"
            type="text"
            maxLength={18}
            value={settings.playerName}
            onChange={(e) => update({ playerName: e.target.value || 'بازیکن' })}
            placeholder="نام خودت را بنویس"
            className="w-full min-h-[48px] rounded-2xl border-2 border-violet-300/45 bg-indigo-950/75 px-4 text-base font-bold text-white placeholder:text-indigo-300/50 focus:border-cyan-300 focus:outline-none"
          />
        </section>

        {/* Language, Theme & Country */}
        <section className="glass-stage rounded-3xl p-4 sm:p-5 space-y-4">
          <div>
            <div className="flex items-center gap-2 text-sm font-extrabold text-cyan-200 mb-2">
              <Globe2 className="h-4 w-4" />
              <span>{ui.languageLabel} (۱۲ زبان)</span>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
              {SUPPORTED_LANGUAGES.map((lang) => {
                const active = (settings.language || 'fa') === lang.code;
                return (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      update({ language: lang.code as AppLanguage });
                    }}
                    className={`rounded-xl border px-2 py-2 text-[11px] font-black transition-all ${
                      active
                        ? 'border-amber-200 bg-amber-400 text-indigo-950'
                        : 'border-white/15 bg-indigo-950/70 text-violet-100 hover:bg-indigo-900/70'
                    }`}
                  >
                    {lang.flagEmoji} {lang.nativeName}
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 text-[10px] text-violet-200/75 leading-relaxed">
              زبان رابط کاربری برای ۱۲ زبان تنظیم می‌شود و متن سؤالات دارای ترجمه دوزبانه (فارسی/انگلیسی) فعال است.
            </p>
          </div>

          <hr className="border-white/10" />

          <div>
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <div className="flex items-center gap-2 text-sm font-extrabold themed-accent-text">
                <Palette className="h-4 w-4" />
                <span>شخصی‌سازی ظاهر و تم‌ها</span>
              </div>
              <span className="text-[11px] font-bold themed-muted">۱۰ تم آماده</span>
            </div>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onOpenAppearance();
              }}
              className="btn-3d btn-3d-gold mb-3 flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-sm font-black"
            >
              <Palette className="h-5 w-5 shrink-0" />
              <span>باز کردن صفحه شخصی‌سازی ظاهر (گالری، رنگ، شفافیت)</span>
            </button>

            <div className="grid grid-cols-2 gap-2">
              {APP_THEMES.slice(0, 4).map((t) => {
                const active = (settings.themeId || 'cosmic_purple') === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      update({
                        themeId: t.id as AppThemeId,
                        appearance: {
                          ...(settings.appearance || {
                            panelOpacity: t.palette.panelOpacity,
                            customColors: {},
                            wallpaperEnabled: true,
                            wallpaperFilters: { darkness: 38, brightness: 95, blur: 0, opacity: 92 },
                          }),
                          themeId: t.id as AppThemeId,
                          panelOpacity: t.palette.panelOpacity,
                          customColors: {},
                        },
                      });
                    }}
                    className={`flex items-center gap-2 rounded-2xl border-2 px-3 py-2 text-xs font-black transition-all ${
                      active ? 'btn-3d-cyan' : 'themed-border themed-text opacity-90 hover:opacity-100'
                    }`}
                  >
                    <span
                      className="h-5 w-5 shrink-0 rounded-full border border-white/50"
                      style={{ background: t.previewGradient }}
                    />
                    <span className="truncate">{(settings.language || 'fa') === 'fa' ? t.labelFa : t.labelEn}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <hr className="border-white/10" />

          <div>
            <div className="flex items-center gap-2 text-sm font-extrabold text-emerald-200 mb-2">
              <MapPin className="h-4 w-4" />
              <span>{ui.countryLabel}</span>
            </div>
            <select
              value={settings.countryCode || 'IR'}
              onChange={(e) => update({ countryCode: e.target.value })}
              className="w-full min-h-[44px] rounded-2xl border border-violet-300/35 bg-indigo-950/85 px-3 text-sm font-bold text-white focus:border-cyan-300 focus:outline-none"
            >
              {COUNTRIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.flag} {(settings.language || 'fa') === 'fa' ? c.nameFa : c.nameEn}
                </option>
              ))}
            </select>
          </div>
        </section>

        {/* Sound & Music */}
        <section className="glass-stage rounded-3xl p-4 sm:p-5 space-y-5">
          {/* SFX Toggle */}
          <div>
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-400/20 text-cyan-300 border border-cyan-300/35">
                  <Volume2 className="h-5 w-5" />
                </span>
                <div>
                  <div className="text-sm sm:text-base font-extrabold text-white">افکت‌های صوتی</div>
                  <div className="text-xs text-indigo-200/80">صدای دکمه‌ها، پاسخ درست و اشتباه</div>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={settings.sfxEnabled}
                onClick={() => {
                  const nextVal = !settings.sfxEnabled;
                  update({ sfxEnabled: nextVal });
                  if (nextVal) {
                    window.setTimeout(() => soundEngine.playCorrect(1), 50);
                  }
                }}
                className={`relative h-8 w-14 shrink-0 rounded-full border-2 transition-colors ${
                  settings.sfxEnabled
                    ? 'bg-emerald-500 border-emerald-200'
                    : 'bg-indigo-950 border-white/25'
                }`}
              >
                <span
                  className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${
                    settings.sfxEnabled ? 'left-0.5' : 'right-0.5'
                  }`}
                />
              </button>
            </div>

            {settings.sfxEnabled && (
              <div className="mt-3 flex items-center gap-3">
                <input
                  type="range"
                  min={0.1}
                  max={1}
                  step={0.05}
                  value={settings.sfxVolume}
                  onChange={(e) => update({ sfxVolume: Number(e.target.value) })}
                  className="quiz-slider flex-1"
                  aria-label="بلندی افکت صوتی"
                />
                <span className="w-11 text-left text-xs font-extrabold text-cyan-200 tabular-nums">
                  {toFa(Math.round(settings.sfxVolume * 100))}٪
                </span>
              </div>
            )}
          </div>

          <hr className="border-white/10" />

          {/* Music Toggle */}
          <div>
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-400/20 text-purple-200 border border-purple-300/35">
                  <Music className="h-5 w-5" />
                </span>
                <div>
                  <div className="text-sm sm:text-base font-extrabold text-white">موسیقی پس‌زمینه</div>
                  <div className="text-xs text-indigo-200/80">ملودی ملایم و شاد در طول بازی</div>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={settings.musicEnabled}
                onClick={() => update({ musicEnabled: !settings.musicEnabled })}
                className={`relative h-8 w-14 shrink-0 rounded-full border-2 transition-colors ${
                  settings.musicEnabled
                    ? 'bg-emerald-500 border-emerald-200'
                    : 'bg-indigo-950 border-white/25'
                }`}
              >
                <span
                  className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${
                    settings.musicEnabled ? 'left-0.5' : 'right-0.5'
                  }`}
                />
              </button>
            </div>

            {settings.musicEnabled && (
              <div className="mt-3 flex items-center gap-3">
                <input
                  type="range"
                  min={0.1}
                  max={1}
                  step={0.05}
                  value={settings.musicVolume}
                  onChange={(e) => update({ musicVolume: Number(e.target.value) })}
                  className="quiz-slider flex-1"
                  aria-label="بلندی موسیقی"
                />
                <span className="w-11 text-left text-xs font-extrabold text-cyan-200 tabular-nums">
                  {toFa(Math.round(settings.musicVolume * 100))}٪
                </span>
              </div>
            )}
          </div>

          <hr className="border-white/10" />

          {/* Vibration Toggle */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-400/20 text-amber-300 border border-amber-300/35">
                <Smartphone className="h-5 w-5" />
              </span>
              <div>
                <div className="text-sm sm:text-base font-extrabold text-white">لرزش در پاسخ</div>
                <div className="text-xs text-indigo-200/80">ویبره کوتاه هنگام لمس در موبایل</div>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={settings.vibrationEnabled}
              onClick={() => update({ vibrationEnabled: !settings.vibrationEnabled })}
              className={`relative h-8 w-14 shrink-0 rounded-full border-2 transition-colors ${
                settings.vibrationEnabled
                  ? 'bg-emerald-500 border-emerald-200'
                  : 'bg-indigo-950 border-white/25'
              }`}
            >
              <span
                className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${
                  settings.vibrationEnabled ? 'left-0.5' : 'right-0.5'
                }`}
              />
            </button>
          </div>

          <hr className="border-white/10" />

          {/* Smart Guide Bot Toggle */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-400/15 border border-cyan-300/35">
                  <QuizzyMascot
                    asDiv
                    hideShadow
                    lite
                    disableAura
                    pixelSize={34}
                    equipped={equipped}
                  />
                </span>
                <div>
                  <div className="text-sm sm:text-base font-extrabold text-white">دستیار هوشمند کوئیزی</div>
                  <div className="text-xs text-indigo-200/80">
                    {guideBotHidden
                      ? 'به‌طور موقت مخفی است (با باز کردن مجدد برنامه برمی‌گردد)'
                      : 'ربات شناور فعال روی تمام صفحات و بازی‌ها'}
                  </div>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={!guideBotHidden}
                aria-label={guideBotHidden ? 'نمایش مجدد دستیار هوشمند کوئیزی' : 'مخفی‌سازی موقت دستیار هوشمند کوئیزی'}
                onClick={() => {
                  soundEngine.playClick();
                  onSetGuideBotHidden?.(!guideBotHidden);
                }}
                className={`relative h-8 w-14 shrink-0 rounded-full border-2 transition-colors ${
                  !guideBotHidden
                    ? 'bg-emerald-500 border-emerald-200'
                    : 'bg-indigo-950 border-white/25'
                }`}
              >
                <span
                  className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${
                    !guideBotHidden ? 'left-0.5' : 'right-0.5'
                  }`}
                />
              </button>
            </div>

            {guideBotHidden && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onSetGuideBotHidden?.(false);
                }}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-300/60 bg-emerald-500/25 px-3 py-2.5 text-xs font-black text-emerald-100 hover:bg-emerald-500/35 active:scale-[0.98] transition-all"
              >
                <Eye className="h-4 w-4" />
                <span>نمایش مجدد دستیار هوشمند کوئیزی</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                resetGuideBotPrefs();
                if (guideBotHidden) {
                  onSetGuideBotHidden?.(false);
                }
                soundEngine.playClick();
              }}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-amber-300/35 bg-amber-400/10 px-3 py-2 text-xs font-black text-amber-200 hover:bg-amber-400/20 active:scale-[0.98] transition-all"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>بازنشانی اندازه و موقعیت کوئیزی</span>
            </button>
          </div>
        </section>

        {/* Questions per round */}
        <section className="glass-stage rounded-3xl p-4 sm:p-5">
          <div className="text-sm font-extrabold text-cyan-200 mb-3">
            تعداد سؤال در هر مسابقه
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            {([5, 8, 10] as const).map((count) => {
              const active = settings.questionsPerRound === count;
              return (
                <button
                  key={count}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    update({ questionsPerRound: count });
                  }}
                  className={`btn-3d min-h-[50px] rounded-2xl text-base font-black tabular-nums ${
                    active ? 'btn-3d-gold' : 'btn-3d-option'
                  }`}
                >
                  {toFa(count)} سؤال
                </button>
              );
            })}
          </div>
        </section>

        {/* Account, Help & Support Shortcuts */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onOpenVip();
            }}
            className="btn-3d btn-3d-gold sm:col-span-2 flex min-h-[54px] items-center justify-center gap-2 rounded-2xl px-4 text-sm font-black"
          >
            <Crown className="h-5 w-5 shrink-0 text-amber-950" />
            <span>
              {isOwnerVerified
                ? 'اشتراک VIP دائمی مالک (فعال)'
                : isVipActive
                  ? 'مدیریت اشتراک VIP (فعال)'
                  : 'اشتراک ویژه VIP — ۴۰٬۰۰۰ تومان'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onOpenAuth();
            }}
            className="btn-3d btn-3d-cyan flex min-h-[52px] items-center justify-center gap-2 rounded-2xl px-4 text-sm font-black"
          >
            <Cloud className="h-5 w-5 shrink-0" />
            <span>{user ? 'مدیریت حساب ابری' : 'حساب کاربری و ورود'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onOpenHelp();
            }}
            className="btn-3d btn-3d-blue flex min-h-[52px] items-center justify-center gap-2 rounded-2xl px-4 text-sm font-black"
          >
            <HelpCircle className="h-5 w-5 shrink-0" />
            <span>راهنمای بازی</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onOpenSupport();
            }}
            className={`btn-3d btn-3d-purple flex min-h-[52px] items-center justify-center gap-2 rounded-2xl px-4 text-sm font-black ${
              isOwnerVerified || ownerNeedsVerification ? '' : 'sm:col-span-2'
            }`}
          >
            <Headphones className="h-5 w-5 shrink-0" />
            <span>پشتیبانی و پیگیری پیام‌ها</span>
            {unreadRepliesCount > 0 && (
              <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-rose-500 px-1.5 text-[10px] font-black text-white shadow">
                {toFa(unreadRepliesCount)}
              </span>
            )}
          </button>

          {isOwnerVerified && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onOpenOwnerPanel();
              }}
              className="btn-3d btn-3d-gold flex min-h-[52px] items-center justify-center gap-2 rounded-2xl px-4 text-sm font-black"
            >
              <ShieldCheck className="h-5 w-5 shrink-0 text-sky-900" />
              <span>پنل مدیریت مالک</span>
            </button>
          )}
          {!isOwnerVerified && ownerNeedsVerification && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onOpenOwnerPanel();
              }}
              className="btn-3d btn-3d-gold flex min-h-[52px] items-center justify-center gap-2 rounded-2xl px-4 text-xs font-black"
            >
              <ShieldCheck className="h-5 w-5 shrink-0 text-amber-950" />
              <span>تأیید ایمیل مالک</span>
            </button>
          )}
        </div>

        {/* Reset Data */}
        <button
          type="button"
          onClick={() => setConfirmOpen(true)}
          className="btn-3d btn-3d-red flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-base font-extrabold"
        >
          <Trash2 className="h-5 w-5" />
          <span>بازنشانی کامل اطلاعات و رکوردها</span>
        </button>
      </div>

      <ConfirmModal
        open={confirmOpen}
        title="بازنشانی کامل بازی؟"
        message="تمام رکوردها، تاریخچه بازی‌ها و تنظیمات به حالت اولیه بازمی‌گردند."
        confirmLabel="بله، بازنشانی شود"
        onConfirm={() => {
          setConfirmOpen(false);
          onResetAllData();
        }}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
