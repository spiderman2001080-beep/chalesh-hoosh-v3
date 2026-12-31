import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Home,
  ImagePlus,
  Loader2,
  Palette,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Trash2,
  Trophy,
  User,
} from 'lucide-react';
import {
  APP_THEMES,
  DEFAULT_WALLPAPER_FILTERS,
  createDefaultAppearance,
  getAppThemeConfig,
  hexToRgbString,
  normalizeAppearanceConfig,
  resolveAppearance,
} from '../../data/themes';
import { useI18n } from '../../i18n/I18nContext';
import {
  AppearanceConfig,
  AppThemeId,
  ThemeCustomColors,
  WallpaperFilters,
} from '../../types/game';
import { soundEngine } from '../../utils/audio';
import { pickImageFromGallery } from '../../utils/photoPicker';
import { WallpaperRecord, isSafeWallpaperDataUrl } from '../../utils/wallpaperDb';
import { ConfirmModal } from '../ConfirmModal';
import { WallpaperCropModal } from '../WallpaperCropModal';

interface AppearanceScreenProps {
  savedAppearance: AppearanceConfig;
  savedWallpaper: WallpaperRecord | null;
  playerName: string;
  onPreviewChange: (draft: AppearanceConfig, draftWallpaper: WallpaperRecord | null) => void;
  onSave: (next: AppearanceConfig, nextWallpaper: WallpaperRecord | null, wallpaperChanged: boolean) => Promise<void>;
  onCancelPreview: () => void;
  onBack: () => void;
}

type StudioTab = 'themes' | 'wallpaper' | 'colors';

const COLOR_FIELDS: { key: keyof ThemeCustomColors; labelFa: string; labelEn: string }[] = [
  { key: 'primary', labelFa: 'رنگ اصلی برنامه', labelEn: 'Primary Color' },
  { key: 'secondary', labelFa: 'رنگ ثانویه', labelEn: 'Secondary Color' },
  { key: 'accent', labelFa: 'رنگ تأکیدی', labelEn: 'Accent Color' },
  { key: 'button', labelFa: 'رنگ دکمه‌ها', labelEn: 'Button Color' },
  { key: 'surface', labelFa: 'رنگ کارت‌ها و پنل‌ها', labelEn: 'Cards & Panels' },
  { key: 'text', labelFa: 'رنگ متن‌ها', labelEn: 'Text Color' },
  { key: 'bottomNav', labelFa: 'رنگ نوار پایین', labelEn: 'Bottom Bar' },
  { key: 'topBar', labelFa: 'رنگ نوار بالایی', labelEn: 'Top Bar' },
];

const OPACITY_PRESETS: { label: string; value: number }[] = [
  { label: 'شیشه‌ای', value: 0.45 },
  { label: 'متعادل', value: 0.72 },
  { label: 'نیمه‌مات', value: 0.88 },
  { label: 'مات', value: 0.98 },
];

export function AppearanceScreen({
  savedAppearance,
  savedWallpaper,
  playerName,
  onPreviewChange,
  onSave,
  onCancelPreview,
  onBack,
}: AppearanceScreenProps) {
  const { ui, language } = useI18n();
  const isFa = language === 'fa' || language === 'ar';

  const [tab, setTab] = useState<StudioTab>('themes');
  const [draft, setDraft] = useState<AppearanceConfig>(() => normalizeAppearanceConfig(savedAppearance));
  const [draftWallpaper, setDraftWallpaper] = useState<WallpaperRecord | null>(savedWallpaper);
  const [wallpaperChanged, setWallpaperChanged] = useState(false);

  const [pickingImage, setPickingImage] = useState(false);
  const [cropSource, setCropSource] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const resolved = useMemo(() => resolveAppearance(draft), [draft]);

  const hasUnsavedChanges = useMemo(() => {
    return (
      wallpaperChanged ||
      JSON.stringify(normalizeAppearanceConfig(draft)) !== JSON.stringify(normalizeAppearanceConfig(savedAppearance))
    );
  }, [draft, savedAppearance, wallpaperChanged]);

  // Apply live preview globally while editing so every surface reflects user choices in real time
  useEffect(() => {
    onPreviewChange(draft, draftWallpaper);
  }, [draft, draftWallpaper, onPreviewChange]);

  const showToast = (type: 'ok' | 'err', text: string) => {
    setStatusMsg({ type, text });
    window.setTimeout(() => setStatusMsg((cur) => (cur?.text === text ? null : cur)), 3800);
  };

  const handleSelectTheme = (themeId: AppThemeId) => {
    soundEngine.playClick();
    const themeCfg = getAppThemeConfig(themeId);
    setDraft((prev) => ({
      ...prev,
      themeId: themeCfg.id,
      panelOpacity: themeCfg.palette.panelOpacity,
      customColors: {},
    }));
  };

  const handleSetColor = (key: keyof ThemeCustomColors, value: string) => {
    setDraft((prev) => ({
      ...prev,
      customColors: {
        ...prev.customColors,
        [key]: value.toLowerCase(),
      },
    }));
  };

  const handleResetSingleColor = (key: keyof ThemeCustomColors) => {
    soundEngine.playClick();
    setDraft((prev) => {
      const next = { ...prev.customColors };
      delete next[key];
      return { ...prev, customColors: next };
    });
  };

  const handleFilterChange = (key: keyof WallpaperFilters, val: number) => {
    setDraft((prev) => ({
      ...prev,
      wallpaperFilters: {
        ...prev.wallpaperFilters,
        [key]: val,
      },
    }));
  };

  const handlePickFromGallery = async () => {
    if (pickingImage) return;
    soundEngine.playClick();
    setPickingImage(true);
    try {
      const picked = await pickImageFromGallery();
      if (picked?.dataUrl) {
        setCropSource(picked.dataUrl);
      }
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'انتخاب تصویر از گالری ناموفق بود.');
    } finally {
      setPickingImage(false);
    }
  };

  const handleConfirmCrop = (wp: WallpaperRecord) => {
    setCropSource(null);
    setDraftWallpaper(wp);
    setWallpaperChanged(true);
    setDraft((prev) => ({ ...prev, wallpaperEnabled: true }));
    soundEngine.playCorrect(1);
    showToast('ok', 'پیش‌نمایش پس‌زمینه آماده شد. برای ثبت دائمی روی «ذخیره تغییرات» بزنید.');
  };

  const handleRemoveWallpaper = () => {
    soundEngine.playClick();
    setDraftWallpaper(null);
    setWallpaperChanged(true);
    showToast('ok', 'تصویر حذف شد؛ برای بازگشت به پس‌زمینه اصلی ذخیره کنید.');
  };

  const handleSaveChanges = async () => {
    if (saving) return;
    soundEngine.playClick();
    setSaving(true);
    try {
      await onSave(draft, draftWallpaper, wallpaperChanged);
      setWallpaperChanged(false);
      soundEngine.playVictory();
      showToast('ok', 'تنظیمات ظاهری با موفقیت ذخیره شد.');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'ذخیره تنظیمات ظاهری با خطا مواجه شد.');
    } finally {
      setSaving(false);
    }
  };

  const handleResetAll = async () => {
    setConfirmResetOpen(false);
    soundEngine.playClick();
    const def = createDefaultAppearance('cosmic_purple');
    setDraft(def);
    setDraftWallpaper(null);
    setWallpaperChanged(true);
    setSaving(true);
    try {
      await onSave(def, null, true);
      setWallpaperChanged(false);
      showToast('ok', 'تمام تنظیمات ظاهری به حالت پیش‌فرض بازنشانی شد.');
    } catch {
      showToast('err', 'بازنشانی تنظیمات با خطا مواجه شد.');
    } finally {
      setSaving(false);
    }
  };

  const handleExit = () => {
    soundEngine.playClick();
    if (hasUnsavedChanges) {
      onCancelPreview();
    }
    onBack();
  };

  const safePreviewWp =
    draft.wallpaperEnabled && draftWallpaper && isSafeWallpaperDataUrl(draftWallpaper.dataUrl)
      ? draftWallpaper.dataUrl
      : null;

  const wpFilters = draft.wallpaperFilters;

  return (
    <div className="animate-screen-enter flex min-h-dvh w-full flex-col px-3 sm:px-6 pt-[max(0.75rem,env(safe-area-inset-top))] pb-28 max-w-md md:max-w-2xl mx-auto">
      {/* Header */}
      <header className="flex items-center justify-between gap-3 mb-4">
        <button
          type="button"
          onClick={handleExit}
          aria-label={ui.back}
          className="btn-3d btn-3d-purple flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl"
        >
          <ArrowRight className="h-5 w-5" />
        </button>

        <div className="min-w-0 text-center">
          <h2 className="text-xl sm:text-2xl font-black themed-accent-text truncate">
            {isFa ? 'شخصی‌سازی ظاهر' : ui.appearanceTitle}
          </h2>
          <p className="text-[11px] font-bold themed-muted truncate">
            {isFa ? 'تأثیر سراسری روی تمام صفحات برنامه' : 'Applies globally across all screens'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setConfirmResetOpen(true)}
          aria-label="بازنشانی تنظیمات ظاهری"
          title="بازنشانی"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border themed-border themed-surface themed-text hover:opacity-85 transition-opacity"
        >
          <RotateCcw className="h-4.5 w-4.5" />
        </button>
      </header>

      {/* Status Toast */}
      {statusMsg && (
        <div
          className={`mb-3 rounded-2xl border px-3.5 py-2.5 text-xs font-extrabold text-center ${
            statusMsg.type === 'ok'
              ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-100'
              : 'border-rose-400/50 bg-rose-500/20 text-rose-100'
          }`}
          role="status"
        >
          {statusMsg.text}
        </div>
      )}

      {/* 1. Live App Mini Preview */}
      <section className="glass-stage rounded-3xl p-3 sm:p-4 mb-4">
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <span className="text-xs font-black themed-text">
            {isFa ? 'پیش‌نمایش زنده برنامه' : 'Live App Preview'}
          </span>
          <span className="text-[11px] font-bold themed-muted truncate">
            {isFa ? resolved.config.labelFa : resolved.config.labelEn}
          </span>
        </div>

        <div
          className="relative overflow-hidden rounded-2xl border shadow-inner h-44 sm:h-48 transition-all duration-300"
          style={{
            backgroundColor: resolved.bgColor,
            borderColor: resolved.borderColor,
          }}
        >
          {/* Preview Background */}
          {safePreviewWp ? (
            <img
              src={safePreviewWp}
              alt=""
              className="absolute inset-0 h-full w-full object-cover transition-opacity duration-200"
              style={{
                opacity: wpFilters.opacity / 100,
                filter: `brightness(${wpFilters.brightness}%) blur(${wpFilters.blur}px)`,
                transform: wpFilters.blur > 0 ? 'scale(1.08)' : 'none',
              }}
            />
          ) : (
            <div
              className="absolute inset-0"
              style={{ background: resolved.config.previewGradient }}
            />
          )}
          <div
            className="absolute inset-0"
            style={{
              background: safePreviewWp
                ? `rgba(0,0,0,${wpFilters.darkness / 100})`
                : resolved.config.overlayGradient,
            }}
          />

          {/* Mini App Shell */}
          <div className="relative z-10 flex h-full flex-col justify-between p-2.5">
            {/* Mini Top Bar */}
            <div
              className="flex items-center justify-between rounded-xl border px-2.5 py-1.5 backdrop-blur-md"
              style={{
                backgroundColor: `rgba(${hexToRgbString(resolved.topBar)}, ${Math.min(0.96, resolved.panelOpacity + 0.06)})`,
                borderColor: resolved.borderColor,
                color: resolved.topBarText,
              }}
            >
              <span className="text-[10px] font-black truncate">{playerName}</span>
              <span
                className="text-[10px] font-black"
                style={{ color: resolved.accent }}
              >
                چالش هوش
              </span>
            </div>

            {/* Mini Content Card */}
            <div
              className="rounded-xl border px-3 py-2 backdrop-blur-md space-y-2"
              style={{
                backgroundColor: `rgba(${hexToRgbString(resolved.surface)}, ${resolved.panelOpacity})`,
                borderColor: resolved.borderColor,
                color: resolved.text,
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-black truncate">
                  {isFa ? 'نمونه کارت و متن بازی' : 'Sample Game Panel'}
                </span>
                <span
                  className="text-[10px] font-bold"
                  style={{ color: resolved.secondary }}
                >
                  {Math.round(resolved.panelOpacity * 100)}%
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <div
                  className="rounded-lg py-1.5 text-center text-[10px] font-black shadow-sm"
                  style={{
                    backgroundColor: resolved.button,
                    color: resolved.buttonText,
                  }}
                >
                  {isFa ? 'شروع بازی' : 'Play'}
                </div>
                <div
                  className="rounded-lg py-1.5 text-center text-[10px] font-black shadow-sm"
                  style={{
                    backgroundColor: resolved.primary,
                    color: resolved.primaryText,
                  }}
                >
                  {isFa ? 'دکمه‌ اصلی' : 'Primary'}
                </div>
              </div>
            </div>

            {/* Mini Bottom Nav */}
            <div
              className="grid grid-cols-3 gap-1 rounded-xl border px-2 py-1.5 backdrop-blur-md"
              style={{
                backgroundColor: `rgba(${hexToRgbString(resolved.bottomNav)}, ${Math.min(0.96, resolved.panelOpacity + 0.06)})`,
                borderColor: resolved.borderColor,
                color: resolved.bottomNavText,
              }}
            >
              <div
                className="flex items-center justify-center rounded-lg py-0.5"
                style={{ backgroundColor: resolved.secondary, color: resolved.secondaryText }}
              >
                <Home className="h-3.5 w-3.5" />
              </div>
              <div className="flex items-center justify-center opacity-70">
                <Trophy className="h-3.5 w-3.5" />
              </div>
              <div className="flex items-center justify-center opacity-70">
                <User className="h-3.5 w-3.5" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Studio Section Tabs */}
      <nav
        className="grid grid-cols-3 gap-1.5 rounded-2xl border themed-border p-1.5 mb-4 glass-stage"
        aria-label="بخش‌های شخصی‌سازی ظاهر"
      >
        <button
          type="button"
          onClick={() => { soundEngine.playClick(); setTab('themes'); }}
          className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-black transition-all whitespace-nowrap ${
            tab === 'themes' ? 'btn-3d-gold shadow-sm' : 'themed-text opacity-80 hover:opacity-100'
          }`}
        >
          <Palette className="h-4 w-4 shrink-0" />
          <span>{isFa ? 'تم‌ها (۱۰)' : 'Themes'}</span>
        </button>

        <button
          type="button"
          onClick={() => { soundEngine.playClick(); setTab('wallpaper'); }}
          className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-black transition-all whitespace-nowrap ${
            tab === 'wallpaper' ? 'btn-3d-gold shadow-sm' : 'themed-text opacity-80 hover:opacity-100'
          }`}
        >
          <ImagePlus className="h-4 w-4 shrink-0" />
          <span>{isFa ? 'پس‌زمینه' : 'Wallpaper'}</span>
        </button>

        <button
          type="button"
          onClick={() => { soundEngine.playClick(); setTab('colors'); }}
          className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-black transition-all whitespace-nowrap ${
            tab === 'colors' ? 'btn-3d-gold shadow-sm' : 'themed-text opacity-80 hover:opacity-100'
          }`}
        >
          <SlidersHorizontal className="h-4 w-4 shrink-0" />
          <span>{isFa ? 'رنگ و شفافیت' : 'Colors'}</span>
        </button>
      </nav>

      {/* TAB 1: Ready Themes Gallery */}
      {tab === 'themes' && (
        <section className="grid grid-cols-2 gap-3 pb-4">
          {APP_THEMES.map((t) => {
            const active = resolved.config.id === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => handleSelectTheme(t.id)}
                className={`group relative overflow-hidden rounded-2xl border-2 text-right transition-all active:scale-[0.98] ${
                  active ? 'shadow-lg' : 'opacity-95 hover:opacity-100'
                }`}
                style={{
                  borderColor: active ? resolved.accent : 'rgba(255,255,255,0.18)',
                  backgroundColor: t.palette.surface,
                }}
              >
                {/* Visual Miniature Preview */}
                <div
                  className="relative h-24 w-full overflow-hidden p-2 flex flex-col justify-between"
                  style={{ background: t.previewGradient }}
                >
                  <div
                    className="h-3.5 w-14 rounded-full opacity-90"
                    style={{ backgroundColor: t.palette.topBar }}
                  />
                  <div
                    className="rounded-lg border p-1.5 backdrop-blur-sm flex items-center justify-between gap-1"
                    style={{
                      backgroundColor: `rgba(${hexToRgbString(t.palette.surface)}, ${t.palette.panelOpacity})`,
                      borderColor: t.palette.borderColor,
                    }}
                  >
                    <span
                      className="h-2.5 w-10 rounded-full"
                      style={{ backgroundColor: t.palette.text, opacity: 0.85 }}
                    />
                    <span
                      className="h-4 w-8 rounded-md"
                      style={{ backgroundColor: t.palette.button }}
                    />
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: t.palette.primary }} />
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: t.palette.secondary }} />
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: t.palette.accent }} />
                  </div>

                  {active && (
                    <span
                      className="absolute top-2 left-2 flex h-6 w-6 items-center justify-center rounded-full shadow-md"
                      style={{ backgroundColor: t.palette.accent, color: t.isLight ? '#ffffff' : '#0f172a' }}
                    >
                      <Check className="h-3.5 w-3.5" strokeWidth={3} />
                    </span>
                  )}
                </div>

                {/* Theme Metadata */}
                <div
                  className="px-3 py-2.5"
                  style={{ color: t.palette.text }}
                >
                  <div className="text-xs font-black truncate">
                    {isFa ? t.labelFa : t.labelEn}
                  </div>
                  <div
                    className="text-[10px] font-medium truncate mt-0.5"
                    style={{ color: t.palette.textMuted }}
                  >
                    {isFa ? t.descFa : t.descEn}
                  </div>
                </div>
              </button>
            );
          })}
        </section>
      )}

      {/* TAB 2: Gallery Wallpaper & Image Filters */}
      {tab === 'wallpaper' && (
        <section className="glass-stage rounded-3xl p-4 sm:p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handlePickFromGallery}
              disabled={pickingImage}
              className="btn-3d btn-3d-cyan flex min-h-[52px] items-center justify-center gap-2 rounded-2xl px-4 text-sm font-black disabled:opacity-60"
            >
              {pickingImage ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  <span>در حال باز کردن گالری...</span>
                </>
              ) : (
                <>
                  <ImagePlus className="h-5 w-5" />
                  <span>{draftWallpaper ? 'تغییر تصویر از گالری' : 'انتخاب تصویر از گالری'}</span>
                </>
              )}
            </button>

            {draftWallpaper && (
              <button
                type="button"
                onClick={handleRemoveWallpaper}
                className="btn-3d btn-3d-red flex min-h-[52px] items-center justify-center gap-2 rounded-2xl px-4 text-sm font-black"
              >
                <Trash2 className="h-5 w-5" />
                <span>حذف و بازگشت به پیش‌فرض</span>
              </button>
            )}
          </div>

          <p className="text-[11px] font-medium themed-muted leading-relaxed">
            انتخاب تصویر از طریق Android Photo Picker انجام می‌شود و هیچ دسترسی غیرضروری به تمام فایل‌های گوشی درخواست نمی‌شود.
          </p>

          {draftWallpaper && (
            <>
              <div className="flex items-center justify-between gap-3 pt-1">
                <span className="text-xs font-extrabold themed-text">
                  نمایش تصویر پس‌زمینه
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={draft.wallpaperEnabled}
                  onClick={() => setDraft((p) => ({ ...p, wallpaperEnabled: !p.wallpaperEnabled }))}
                  className={`relative h-8 w-14 shrink-0 rounded-full border-2 transition-colors ${
                    draft.wallpaperEnabled ? 'bg-emerald-500 border-emerald-200' : 'bg-black/30 border-white/25'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${
                      draft.wallpaperEnabled ? 'left-0.5' : 'right-0.5'
                    }`}
                  />
                </button>
              </div>

              <div className="space-y-3.5 pt-2 border-t themed-border">
                <FilterSlider
                  label="میزان تاریکی"
                  value={wpFilters.darkness}
                  min={0}
                  max={85}
                  unit="%"
                  onChange={(v) => handleFilterChange('darkness', v)}
                />
                <FilterSlider
                  label="میزان روشنایی"
                  value={wpFilters.brightness}
                  min={40}
                  max={160}
                  unit="%"
                  onChange={(v) => handleFilterChange('brightness', v)}
                />
                <FilterSlider
                  label="میزان محوشدگی"
                  value={wpFilters.blur}
                  min={0}
                  max={24}
                  unit="px"
                  onChange={(v) => handleFilterChange('blur', v)}
                />
                <FilterSlider
                  label="شفافیت تصویر"
                  value={wpFilters.opacity}
                  min={10}
                  max={100}
                  unit="%"
                  onChange={(v) => handleFilterChange('opacity', v)}
                />

                <button
                  type="button"
                  onClick={() =>
                    setDraft((p) => ({ ...p, wallpaperFilters: { ...DEFAULT_WALLPAPER_FILTERS } }))
                  }
                  className="text-xs font-bold themed-accent-text underline underline-offset-4"
                >
                  بازگردانی تنظیمات فیلتر تصویر
                </button>
              </div>
            </>
          )}
        </section>
      )}

      {/* TAB 3: Custom Colors & Panel Transparency */}
      {tab === 'colors' && (
        <div className="space-y-4">
          {/* Panel Transparency */}
          <section className="glass-stage rounded-3xl p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-black themed-text">میزان شفافیت پنل‌ها</span>
              <span className="text-xs font-black tabular-nums themed-accent-text">
                {Math.round(draft.panelOpacity * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={25}
              max={100}
              step={1}
              value={Math.round(draft.panelOpacity * 100)}
              onChange={(e) => setDraft((p) => ({ ...p, panelOpacity: Number(e.target.value) / 100 }))}
              className="quiz-slider w-full"
              aria-label="میزان شفافیت پنل‌ها"
            />
            <div className="grid grid-cols-4 gap-1.5 pt-1">
              {OPACITY_PRESETS.map((preset) => {
                const active = Math.abs(draft.panelOpacity - preset.value) < 0.04;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setDraft((p) => ({ ...p, panelOpacity: preset.value }));
                    }}
                    className={`min-h-[38px] rounded-xl border text-[11px] font-black transition-all ${
                      active ? 'btn-3d-gold' : 'themed-border themed-text opacity-85 hover:opacity-100'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Low Contrast Safety Warning */}
          {resolved.lowContrastWarning && (
            <div className="flex items-center gap-2 rounded-2xl border border-amber-400/60 bg-amber-500/20 px-3.5 py-2.5 text-xs font-bold text-amber-100">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-300" />
              <span>کنتراست بین رنگ متن و پنل کم است؛ برای خوانایی بهتر یکی از آن‌ها را تغییر دهید.</span>
            </div>
          )}

          {/* 8 Custom Color Pickers */}
          <section className="glass-stage rounded-3xl p-4 sm:p-5 space-y-2.5">
            <div className="flex items-center justify-between mb-1">
              <span className="text-sm font-black themed-text">شخصی‌سازی رنگ‌ها</span>
              {Object.keys(draft.customColors).length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setDraft((p) => ({ ...p, customColors: {} }));
                  }}
                  className="text-xs font-bold themed-accent-text hover:underline"
                >
                  بازنشانی رنگ‌ها
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {COLOR_FIELDS.map(({ key, labelFa, labelEn }) => {
                const currentHex = resolved[key];
                const isCustomized = Boolean(draft.customColors[key]);
                return (
                  <div
                    key={key}
                    className="flex items-center justify-between gap-2.5 rounded-2xl border themed-border px-3 py-2.5"
                    style={{ backgroundColor: `rgba(${hexToRgbString(resolved.bgColor)}, 0.45)` }}
                  >
                    <label
                      htmlFor={`color-${key}`}
                      className="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer"
                    >
                      <span
                        className="relative h-9 w-9 shrink-0 overflow-hidden rounded-xl border-2 border-white/50 shadow-sm"
                        style={{ backgroundColor: currentHex }}
                      >
                        <input
                          id={`color-${key}`}
                          type="color"
                          value={currentHex}
                          onChange={(e) => handleSetColor(key, e.target.value)}
                          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                        />
                      </span>
                      <div className="min-w-0 leading-tight">
                        <div className="text-xs font-black themed-text truncate">
                          {isFa ? labelFa : labelEn}
                        </div>
                        <div className="text-[10px] font-mono themed-muted uppercase">
                          {currentHex}
                        </div>
                      </div>
                    </label>
                    {isCustomized && (
                      <button
                        type="button"
                        onClick={() => handleResetSingleColor(key)}
                        aria-label="بازنشانی این رنگ"
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border themed-border themed-muted hover:themed-text"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* Sticky Save / Cancel Footer */}
      <div
        className="fixed bottom-0 inset-x-0 z-30 border-t px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-md"
        style={{
          backgroundColor: `rgba(${hexToRgbString(resolved.bottomNav)}, ${Math.min(0.96, resolved.panelOpacity + 0.08)})`,
          borderColor: resolved.borderColor,
        }}
      >
        <div className="mx-auto flex max-w-md md:max-w-2xl items-center gap-2.5">
          <button
            type="button"
            onClick={handleExit}
            disabled={saving}
            className="btn-3d btn-3d-option min-h-[48px] px-4 rounded-2xl text-xs sm:text-sm font-black whitespace-nowrap"
          >
            {hasUnsavedChanges ? 'انصراف' : ui.back}
          </button>

          <button
            type="button"
            onClick={handleSaveChanges}
            disabled={saving || !hasUnsavedChanges}
            className="btn-3d btn-3d-gold flex flex-1 min-h-[48px] items-center justify-center gap-2 rounded-2xl px-4 text-sm font-black disabled:opacity-55"
          >
            {saving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>در حال ذخیره...</span>
              </>
            ) : (
              <>
                <Save className="h-4 w-4" />
                <span>{hasUnsavedChanges ? 'ذخیره تغییرات' : 'ذخیره شده'}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {cropSource && (
        <WallpaperCropModal
          imageSrc={cropSource}
          onCancel={() => setCropSource(null)}
          onConfirm={handleConfirmCrop}
        />
      )}

      <ConfirmModal
        open={confirmResetOpen}
        title="بازنشانی تنظیمات ظاهری؟"
        message="تمام رنگ‌های سفارشی، میزان شفافیت و تصویر پس‌زمینه انتخابی حذف شده و ظاهر برنامه به تم اصلی بازمی‌گردد."
        confirmLabel="بله، بازنشانی شود"
        onConfirm={() => { void handleResetAll(); }}
        onCancel={() => setConfirmResetOpen(false)}
      />
    </div>
  );
}

function FilterSlider({
  label,
  value,
  min,
  max,
  unit,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  unit: string;
  onChange: (val: number) => void;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs font-extrabold themed-text">
        <span>{label}</span>
        <span className="tabular-nums themed-accent-text">{value}{unit}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={1}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="quiz-slider w-full"
        aria-label={label}
      />
    </div>
  );
}
