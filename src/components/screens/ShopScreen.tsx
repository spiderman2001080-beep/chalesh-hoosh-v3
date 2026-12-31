import { useCallback, useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  ArrowRight,
  Check,
  Clock,
  Coins,
  Crown,
  History,
  Infinity as InfinityIcon,
  Lock,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { COIN_PACKS, getCoinPackPrice } from '../../data/coinPacks';
import { RARITY_LABEL, SHOP_CATEGORIES, SHOP_ITEMS } from '../../data/shopCatalog';
import {
  CoinStoreConfigResponse,
  DEFAULT_VIP_PRICE_TOMAN,
  fetchCoinStoreConfig,
  fetchMyCoinTransactions,
  grantOwnerFreeCoins,
  initiateCoinPackPayment,
} from '../../lib/firebase';
import {
  AppConfigSettings,
  CoinPackId,
  CoinTransactionRecord,
  EquippedCosmetics,
  PlayerProgress,
  ShopCategory,
  ShopItem,
} from '../../types/game';
import { soundEngine } from '../../utils/audio';
import { formatFaNumber, formatPersianDate, toFa } from '../../utils/persian';
import { QuizzyMascot } from '../QuizzyMascot';
import { OwnerBadge, VipBadge } from '../VipBadge';
import { useI18n } from '../../i18n/I18nContext';

interface ShopScreenProps {
  progress: PlayerProgress;
  playerName?: string;
  user?: User | null;
  appConfig?: AppConfigSettings;
  isOwnerVerified?: boolean;
  isVipActive?: boolean;
  initialSection?: 'cosmetics' | 'coins';
  onOpenVip?: () => void;
  onOpenAuth?: () => void;
  onOwnerCoinsGranted?: (tx: CoinTransactionRecord) => void;
  onBuy: (item: ShopItem) => { ok: boolean; reason?: string };
  onEquip: (item: ShopItem) => void;
  onBack: () => void;
}

const RARITY_STYLES: Record<ShopItem['rarity'], string> = {
  common: 'border-slate-300/40 bg-indigo-950/75',
  rare: 'border-cyan-300/65 bg-sky-950/75',
  epic: 'border-fuchsia-300/75 bg-purple-950/80',
  legendary: 'border-yellow-300/90 bg-gradient-to-br from-amber-950/85 via-purple-950/85 to-indigo-950/90',
};

const PACK_TIER_STYLES: Record<string, string> = {
  small: 'border-violet-300/55 bg-gradient-to-br from-indigo-950/90 to-purple-950/85',
  medium: 'border-cyan-300/70 bg-gradient-to-br from-sky-950/90 via-indigo-950/90 to-purple-950/85',
  large: 'border-amber-300/80 bg-gradient-to-br from-amber-950/75 via-indigo-950/90 to-purple-950/90',
  special:
    'border-fuchsia-300/85 bg-gradient-to-br from-purple-950/95 via-fuchsia-950/80 to-indigo-950/95 shadow-[0_0_24px_rgba(217,70,239,0.22)]',
  legendary:
    'border-yellow-300 bg-gradient-to-br from-neutral-950 via-purple-950/95 to-amber-950/80 shadow-[0_0_28px_rgba(251,191,36,0.3)]',
};

const TX_STATUS_BADGE: Record<
  CoinTransactionRecord['status'],
  { label: string; cls: string; icon: 'ok' | 'pending' | 'fail' | 'owner' }
> = {
  verified: {
    label: 'تأییدشده',
    cls: 'bg-emerald-400/20 text-emerald-200 border-emerald-300/55',
    icon: 'ok',
  },
  owner_grant: {
    label: 'اعطای رایگان مالک',
    cls: 'bg-amber-400/20 text-amber-200 border-amber-300/60',
    icon: 'owner',
  },
  pending: {
    label: 'در انتظار پرداخت',
    cls: 'bg-sky-400/20 text-sky-200 border-sky-300/55',
    icon: 'pending',
  },
  failed: {
    label: 'ناموفق',
    cls: 'bg-rose-400/20 text-rose-200 border-rose-300/55',
    icon: 'fail',
  },
};

export function ShopScreen({
  progress,
  playerName = 'بازیکن',
  user = null,
  appConfig,
  isOwnerVerified = false,
  isVipActive = false,
  initialSection = 'cosmetics',
  onOpenVip,
  onOpenAuth,
  onOwnerCoinsGranted,
  onBuy,
  onEquip,
  onBack,
}: ShopScreenProps) {
  const { ui } = useI18n();
  const [section, setSection] = useState<'cosmetics' | 'coins'>(initialSection);
  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);
  const [activeCat, setActiveCat] = useState<ShopCategory>('outfit');
  const [previewItem, setPreviewItem] = useState<ShopItem | null>(null);
  const [feedback, setFeedback] = useState<{ text: string; isError?: boolean } | null>(null);

  const [storeConfig, setStoreConfig] = useState<CoinStoreConfigResponse | null>(null);
  const [transactions, setTransactions] = useState<CoinTransactionRecord[]>([]);
  const [loadingTx, setLoadingTx] = useState(false);
  const [busyPackId, setBusyPackId] = useState<CoinPackId | null>(null);
  const [failedImgs, setFailedImgs] = useState<Record<string, boolean>>({});

  const hasVipAccess = isOwnerVerified || isVipActive;
  const vipPriceToman = appConfig?.vipPriceToman || DEFAULT_VIP_PRICE_TOMAN;

  const loadCoinStore = useCallback(async () => {
    setLoadingTx(true);
    try {
      const [cfg, txs] = await Promise.all([
        fetchCoinStoreConfig(),
        user ? fetchMyCoinTransactions() : Promise.resolve([]),
      ]);
      setStoreConfig(cfg);
      setTransactions(txs);
    } finally {
      setLoadingTx(false);
    }
  }, [user]);

  useEffect(() => {
    if (section === 'coins') {
      void loadCoinStore();
    }
  }, [section, loadCoinStore]);

  const items = useMemo(
    () => SHOP_ITEMS.filter((i) => i.category === activeCat),
    [activeCat],
  );

  const previewEquipped: EquippedCosmetics = useMemo(() => {
    const base = { ...progress.equipped };
    if (!previewItem) return base;
    if (previewItem.category === 'outfit') base.outfit = previewItem.id;
    else if (previewItem.category === 'skin') base.skin = previewItem.id;
    else if (previewItem.category === 'eye_color') base.eyeColor = previewItem.id;
    else if (previewItem.category === 'effect') base.effect = previewItem.id;
    else if (previewItem.category === 'bundle' && previewItem.bundleItems) {
      if (previewItem.bundleItems.includes('wizard_hat')) base.outfit = 'wizard_hat';
      if (previewItem.bundleItems.includes('eye_violet')) base.eyeColor = 'eye_violet';
      if (previewItem.bundleItems.includes('crown')) base.outfit = 'crown';
      if (previewItem.bundleItems.includes('sunset_gold')) base.skin = 'sunset_gold';
      if (previewItem.bundleItems.includes('fx_halo')) base.effect = 'fx_halo';
    }
    return base;
  }, [progress.equipped, previewItem]);

  const isOwned = (item: ShopItem): boolean => {
    if (isOwnerVerified) return true;
    if (item.vipOnly && hasVipAccess) return true;
    if (item.category === 'bundle' && item.bundleItems) {
      return item.bundleItems.every((id) => progress.ownedItems.includes(id));
    }
    return progress.ownedItems.includes(item.id);
  };

  const isEquipped = (item: ShopItem): boolean => {
    const eq = progress.equipped;
    return (
      eq.outfit === item.id ||
      eq.skin === item.id ||
      eq.eyeColor === item.id ||
      eq.effect === item.id ||
      eq.background === item.id ||
      eq.frame === item.id ||
      eq.badge === item.id
    );
  };

  const showToast = (text: string, isError = false) => {
    setFeedback({ text, isError });
    window.setTimeout(() => setFeedback(null), 3200);
  };

  const handleAction = (item: ShopItem) => {
    if (item.vipOnly && !hasVipAccess) {
      soundEngine.playClick();
      onOpenVip?.();
      return;
    }

    if (isOwned(item)) {
      if (item.category !== 'bundle') {
        soundEngine.playClick();
        onEquip(item);
        showToast(`«${item.name}» فعال شد!`);
      }
      return;
    }
    const res = onBuy(item);
    if (res.ok) {
      soundEngine.playCoin();
      showToast(
        isOwnerVerified
          ? `«${item.name}» به‌صورت رایگان فعال شد!`
          : `«${item.name}» با موفقیت خریداری و فعال شد!`,
      );
    } else {
      soundEngine.playWrong();
      showToast(res.reason ?? 'خرید انجام نشد.', true);
    }
  };

  const resolvePackPrice = (packId: CoinPackId): number | null => {
    const liveConfigPrice = getCoinPackPrice(appConfig?.coinPackPrices, packId);
    if (liveConfigPrice !== null) return liveConfigPrice;
    const srvPack = storeConfig?.packs.find((p) => p.id === packId);
    if (srvPack && typeof srvPack.priceToman === 'number' && srvPack.priceToman > 0) {
      return Math.round(srvPack.priceToman);
    }
    return null;
  };

  const handleCoinPackAction = async (packId: CoinPackId) => {
    soundEngine.playClick();
    if (!user) {
      onOpenAuth?.();
      return;
    }

    setBusyPackId(packId);
    try {
      if (isOwnerVerified) {
        const res = await grantOwnerFreeCoins({ packId, playerName });
        if (res.ok && res.transaction) {
          soundEngine.playVictory();
          onOwnerCoinsGranted?.(res.transaction);
          setTransactions((prev) => [res.transaction!, ...prev]);
          showToast(
            `${formatFaNumber(res.transaction.coins)} سکه به‌صورت رایگان به حساب مالک اضافه و ثبت شد!`,
          );
        } else {
          soundEngine.playWrong();
          showToast(res.error ?? 'دریافت رایگان سکه انجام نشد.', true);
        }
        return;
      }

      const price = resolvePackPrice(packId);
      if (!price) {
        showToast('قیمت این بسته هنوز توسط مالک بازی تعیین نشده است.', true);
        return;
      }
      if (!storeConfig?.gatewayConfigured) {
        showToast('درگاه پرداخت آنلاین هنوز روی سرور فعال نشده است.', true);
        return;
      }

      const res = await initiateCoinPackPayment(packId, playerName);
      if (res.ok && res.paymentUrl && /^https:\/\//.test(res.paymentUrl)) {
        window.location.href = res.paymentUrl;
      } else {
        soundEngine.playWrong();
        showToast(res.error ?? 'شروع پرداخت از درگاه انجام نشد.', true);
      }
    } finally {
      setBusyPackId(null);
    }
  };

  const gatewayConfigured = Boolean(storeConfig?.gatewayConfigured);
  const gatewayLabel =
    storeConfig?.gatewayName === 'zarinpal'
      ? storeConfig.sandbox
        ? 'زرین‌پال (آزمایشی)'
        : 'زرین‌پال'
      : storeConfig?.gatewayName === 'idpay'
        ? storeConfig.sandbox
          ? 'آیدی‌پی (آزمایشی)'
          : 'آیدی‌پی'
        : 'پیکربندی‌نشده';

  return (
    <div className="animate-screen-enter flex min-h-dvh w-full flex-col px-4 py-4 sm:px-6 max-w-3xl mx-auto pb-24">
      {/* Header */}
      <header className="flex items-center justify-between gap-2 sm:gap-3 mb-3">
        <button
          type="button"
          onClick={onBack}
          aria-label={ui.back}
          className="btn-3d btn-3d-purple flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl"
        >
          <ArrowRight className="h-6 w-6" />
        </button>

        <div className="text-center flex-1 min-w-0">
          <h2 className="text-xl sm:text-3xl font-black text-amber-300 drop-shadow-[0_3px_0_rgba(59,7,100,0.9)] truncate">
            فروشگاه کوئیزی
          </h2>
        </div>

        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            setSection('coins');
          }}
          className="flex items-center gap-1.5 rounded-2xl bg-indigo-950/85 border-2 border-yellow-300/75 px-3 py-2 text-amber-300 font-black text-sm tabular-nums shrink-0 shadow-md hover:border-amber-200 transition-colors"
          aria-label={ui.buyCoins}
        >
          {isOwnerVerified ? (
            <>
              <InfinityIcon className="h-4 w-4" />
              <span className="text-xs">نامحدود</span>
            </>
          ) : (
            <>
              <Coins className="h-4 w-4" />
              <span>{formatFaNumber(progress.coins)}</span>
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-amber-300 text-indigo-950 text-xs font-black leading-none">
                +
              </span>
            </>
          )}
        </button>
      </header>

      {/* Main Shop Section Switcher */}
      <div className="grid grid-cols-2 gap-2 rounded-2xl bg-indigo-950/80 border border-violet-300/35 p-1.5 mb-3">
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            setSection('cosmetics');
          }}
          className={`min-h-[46px] rounded-xl text-xs sm:text-sm font-black flex items-center justify-center gap-2 transition-all ${
            section === 'cosmetics'
              ? 'bg-gradient-to-l from-cyan-400 to-blue-500 text-indigo-950 shadow-md'
              : 'text-indigo-200 hover:text-white'
          }`}
        >
          <ShoppingBag className="h-4 w-4" />
          <span>آیتم‌های کوئیزی</span>
        </button>

        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            setSection('coins');
          }}
          className={`min-h-[46px] rounded-xl text-xs sm:text-sm font-black flex items-center justify-center gap-2 transition-all ${
            section === 'coins'
              ? 'bg-gradient-to-l from-amber-300 via-yellow-400 to-amber-500 text-neutral-950 shadow-md'
              : 'text-amber-200 hover:text-white'
          }`}
        >
          <Coins className="h-4 w-4" />
          <span>خرید سکه و VIP</span>
        </button>
      </div>

      {feedback && (
        <div
          className={`animate-pop-in mb-3 rounded-2xl border-2 px-4 py-2.5 text-center text-xs sm:text-sm font-black leading-relaxed ${
            feedback.isError
              ? 'bg-rose-950/90 border-rose-300 text-rose-100'
              : 'bg-emerald-950/90 border-emerald-300 text-emerald-100'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {section === 'cosmetics' ? (
        <>
          {/* Live Preview Stage */}
          <section className="glass-stage rounded-3xl p-4 mb-3 flex items-center justify-between gap-4">
            <div className="flex-1 text-right">
              <div className="text-xs font-bold text-cyan-200 flex items-center gap-1.5 mb-1 flex-wrap">
                <Sparkles className="h-3.5 w-3.5 text-yellow-300" />
                <span>پیش‌نمایش زنده</span>
                {isOwnerVerified && (
                  <span className="rounded-full bg-amber-400/20 border border-amber-300/60 px-2 py-0.5 text-[10px] font-black text-amber-200">
                    همه آیتم‌ها رایگان (مالک)
                  </span>
                )}
              </div>
              <h3 className="text-lg font-black text-white flex items-center gap-1.5 flex-wrap">
                <span>{previewItem ? previewItem.name : 'ظاهر فعلی کوئیزی'}</span>
                {previewItem?.vipOnly && <VipBadge size="xs" />}
              </h3>
              <p className="text-xs text-indigo-200/90 mt-0.5 leading-relaxed">
                {previewItem
                  ? previewItem.description
                  : 'روی هر آیتم بزن تا قبل از انتخاب روی کوئیزی ببینی!'}
              </p>
            </div>

            <QuizzyMascot
              mood={previewItem ? 'laugh' : 'idle'}
              size="md"
              equipped={previewEquipped}
              onTap={() => soundEngine.playLaugh()}
            />
          </section>

          {/* Compact Coin & VIP Promo Strip */}
          <div className="grid grid-cols-2 gap-2.5 mb-3">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setSection('coins');
              }}
              className="rounded-2xl border-2 border-amber-300/70 bg-gradient-to-l from-amber-950/90 to-indigo-950/90 px-3 py-2.5 flex items-center justify-between gap-2 text-right hover:border-yellow-200 transition-colors"
            >
              <div className="min-w-0">
                <div className="text-xs font-black text-amber-200 truncate">بسته‌های سکه</div>
                <div className="text-[10px] font-bold text-indigo-200/90 truncate">
                  ۵۰۰ تا ۱۵٬۰۰۰ سکه
                </div>
              </div>
              <Coins className="h-5 w-5 text-yellow-300 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onOpenVip?.();
              }}
              className="rounded-2xl border-2 border-fuchsia-300/70 bg-gradient-to-l from-purple-950/95 to-neutral-950/95 px-3 py-2.5 flex items-center justify-between gap-2 text-right hover:border-amber-300 transition-colors"
            >
              <div className="min-w-0">
                <div className="text-xs font-black text-yellow-200 truncate">اشتراک VIP</div>
                <div className="text-[10px] font-bold text-fuchsia-200/90 truncate tabular-nums">
                  {isOwnerVerified
                    ? 'دائمی (مالک)'
                    : isVipActive
                      ? 'فعال'
                      : `${formatFaNumber(vipPriceToman)} تومان`}
                </div>
              </div>
              <Crown className="h-5 w-5 text-amber-300 shrink-0" />
            </button>
          </div>

          {/* Categories horizontal scroll */}
          <div className="flex gap-2 overflow-x-auto pb-2 mb-3 no-scrollbar">
            {SHOP_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setActiveCat(cat.id);
                  setPreviewItem(null);
                }}
                className={`shrink-0 min-h-[42px] rounded-2xl px-4 text-xs sm:text-sm font-extrabold border-2 transition-all whitespace-nowrap ${
                  activeCat === cat.id
                    ? 'bg-gradient-to-l from-cyan-400 to-blue-500 text-indigo-950 border-white shadow-md'
                    : 'bg-indigo-950/70 text-indigo-200 border-violet-300/30 hover:text-white'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {/* Items Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {items.map((item) => {
              const owned = isOwned(item);
              const equippedNow = isEquipped(item);
              const vipLocked = Boolean(item.vipOnly) && !hasVipAccess;
              const canAfford =
                isOwnerVerified || (item.vipOnly && hasVipAccess) || progress.coins >= item.price;

              return (
                <div
                  key={item.id}
                  onClick={() => {
                    soundEngine.playClick();
                    setPreviewItem(item);
                  }}
                  className={`rounded-3xl border-2 p-4 transition-all cursor-pointer ${
                    item.vipOnly
                      ? 'border-amber-300/90 bg-gradient-to-br from-neutral-950 via-purple-950/90 to-amber-950/60 shadow-[0_0_22px_rgba(251,191,36,0.22)]'
                      : RARITY_STYLES[item.rarity]
                  } ${previewItem?.id === item.id ? 'ring-2 ring-cyan-300 scale-[1.01]' : ''}`}
                >
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="h-11 w-11 shrink-0 rounded-2xl border-2 border-white/50 shadow-inner flex items-center justify-center"
                        style={{ background: item.previewColor ?? '#4c1d95' }}
                      >
                        {item.vipOnly ? (
                          <Crown className="h-5 w-5 text-amber-200 drop-shadow" />
                        ) : owned ? (
                          <Check className="h-6 w-6 text-white drop-shadow" />
                        ) : (
                          <ShoppingBag className="h-5 w-5 text-white drop-shadow" />
                        )}
                      </span>
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h4 className="text-base font-black text-white">{item.name}</h4>
                          {item.vipOnly && <VipBadge size="xs" />}
                        </div>
                        <span className="text-[11px] font-bold text-amber-200">
                          {item.vipOnly ? 'اختصاصی VIP و مالک' : RARITY_LABEL[item.rarity]}
                        </span>
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-indigo-100/85 leading-relaxed mb-3">
                    {item.description}
                  </p>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleAction(item);
                    }}
                    disabled={owned && item.category === 'bundle' && !isOwnerVerified}
                    className={`btn-3d flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl text-sm font-black ${
                      vipLocked
                        ? 'bg-gradient-to-l from-amber-500 via-yellow-400 to-amber-500 text-neutral-950 border-amber-200 shadow-[0_4px_0_rgba(120,53,15,0.85)]'
                        : equippedNow
                          ? 'btn-3d-green'
                          : owned
                            ? 'btn-3d-cyan'
                            : canAfford
                              ? 'btn-3d-gold'
                              : 'bg-indigo-950/80 border border-white/20 text-white/55'
                    }`}
                  >
                    {vipLocked ? (
                      <>
                        <Lock className="h-4 w-4" />
                        <span>مخصوص اعضای VIP</span>
                      </>
                    ) : equippedNow ? (
                      <>
                        <Check className="h-4 w-4" />
                        <span>فعال</span>
                      </>
                    ) : owned ? (
                      <span>
                        {item.category === 'bundle'
                          ? 'دریافت‌شده'
                          : isOwnerVerified
                            ? 'رایگان (مالک) · فعال کن'
                            : item.vipOnly
                              ? 'رایگان VIP · فعال کن'
                              : 'استفاده کن'}
                      </span>
                    ) : (
                      <>
                        {!canAfford && <Lock className="h-4 w-4" />}
                        <Coins className="h-4 w-4" />
                        <span className="tabular-nums">{toFa(item.price)} سکه</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <div className="space-y-4">
          {/* VIP Card & Gateway Info Side-by-Side */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* VIP Membership Card right beside Coin Packs */}
            <section className="rounded-3xl border-2 border-amber-300 bg-gradient-to-br from-neutral-950 via-purple-950/95 to-amber-950/75 p-4 shadow-[0_0_26px_rgba(251,191,36,0.22)] flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2">
                    <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-300 to-yellow-500 text-neutral-950 shadow">
                      <Crown className="h-5 w-5" />
                    </span>
                    <div>
                      <h3 className="text-base font-black text-amber-200">اشتراک ویژه VIP</h3>
                      <div className="text-xs font-bold text-amber-100/85 tabular-nums">
                        {isOwnerVerified
                          ? 'دائمی و رایگان (مالک)'
                          : `${formatFaNumber(vipPriceToman)} تومان / ماهانه`}
                      </div>
                    </div>
                  </div>
                  {isOwnerVerified ? (
                    <OwnerBadge size="xs" />
                  ) : isVipActive ? (
                    <VipBadge size="xs" />
                  ) : null}
                </div>
                <p className="text-xs text-indigo-100/90 leading-relaxed">
                  نشان طلایی، لباس‌های اختصاصی VIP، مأموریت‌های ویژه، ۲۵٪ سکه و XP اضافه و تحلیل پیشرفته عملکرد!
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onOpenVip?.();
                }}
                className="btn-3d btn-3d-gold min-h-[44px] w-full rounded-2xl text-sm font-black"
              >
                {isOwnerVerified || isVipActive ? 'مشاهده جزئیات اشتراک' : 'مشاهده و فعال‌سازی VIP'}
              </button>
            </section>

            {/* Honest Payment Security & Gateway Status */}
            <section className="glass-stage rounded-3xl p-4 flex flex-col justify-between gap-2.5">
              <div className="flex items-start gap-2.5">
                <ShieldCheck
                  className={`h-6 w-6 shrink-0 mt-0.5 ${
                    gatewayConfigured ? 'text-emerald-300' : 'text-amber-300'
                  }`}
                />
                <div className="min-w-0">
                  <h3 className="text-sm font-black text-white mb-1">
                    پرداخت امن و تأیید سمت سرور
                  </h3>
                  <p className="text-xs text-indigo-100/90 leading-relaxed">
                    {isOwnerVerified
                      ? 'شما به‌عنوان مالک اصلی بازی وارد شده‌اید؛ سکه‌ها نامحدود هستند و تمام بسته‌ها بدون پرداخت و با ثبت در تاریخچه قابل دریافتند.'
                      : gatewayConfigured
                        ? `درگاه پرداخت فعال است (${gatewayLabel}). سکه‌ها فقط پس از تأیید نهایی بانک در سرور و بدون امکان تکرار اضافه می‌شوند.`
                        : 'درگاه پرداخت آنلاین هنوز روی سرور پیکربندی نشده است. پس از تنظیم ZARINPAL_MERCHANT_ID یا IDPAY_API_KEY در تنظیمات سرور، پرداخت واقعی فعال می‌شود.'}
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 pt-1 text-[11px] font-bold">
                <span className="text-cyan-200">وضعیت درگاه: {gatewayLabel}</span>
                <button
                  type="button"
                  onClick={() => void loadCoinStore()}
                  className="inline-flex items-center gap-1 rounded-xl border border-white/20 bg-indigo-950/75 px-2.5 py-1 text-white hover:border-cyan-300"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loadingTx ? 'animate-spin' : ''}`} />
                  <span>بروزرسانی</span>
                </button>
              </div>
            </section>
          </div>

          {/* 5 Coin Pack Cards */}
          <section>
            <h3 className="text-base sm:text-lg font-black text-amber-300 mb-3 flex items-center gap-2">
              <Coins className="h-5 w-5" />
              <span>بسته‌های خرید سکه</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {COIN_PACKS.map((pack) => {
                const price = resolvePackPrice(pack.id);
                const busy = busyPackId === pack.id;
                const canBuyNormal = Boolean(user && price && gatewayConfigured);
                const imgBroken = Boolean(failedImgs[pack.id]);

                return (
                  <div
                    key={pack.id}
                    className={`relative rounded-3xl border-2 p-3.5 flex flex-col justify-between gap-3 ${PACK_TIER_STYLES[pack.tier]}`}
                  >
                    {pack.badge && (
                      <span className="absolute top-3 left-3 z-10 rounded-full border border-yellow-200 bg-gradient-to-l from-amber-400 to-yellow-300 px-2.5 py-0.5 text-[10px] font-black text-neutral-950 shadow">
                        {pack.badge}
                      </span>
                    )}

                    <div className="flex sm:flex-col items-center gap-3 text-right sm:text-center">
                      <div className="relative h-20 w-20 sm:h-28 sm:w-28 shrink-0 overflow-hidden rounded-2xl border-2 border-amber-300/60 bg-indigo-950/90 shadow-inner flex items-center justify-center">
                        {!imgBroken ? (
                          <img
                            src={pack.image}
                            alt={pack.title}
                            onError={() =>
                              setFailedImgs((prev) => ({ ...prev, [pack.id]: true }))
                            }
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <Coins className="h-10 w-10 text-yellow-300" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <h4 className="text-base font-black text-white">{pack.title}</h4>
                        <div className="text-xl font-black text-amber-300 tabular-nums mt-0.5">
                          {formatFaNumber(pack.coins)} سکه
                        </div>
                        <p className="text-[11px] text-indigo-100/85 mt-1 leading-relaxed">
                          {pack.subtitle}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="rounded-xl bg-indigo-950/75 border border-white/15 py-1.5 px-2.5 text-center text-xs font-black tabular-nums">
                        {isOwnerVerified ? (
                          <span className="text-amber-300">رایگان · دسترسی مالک</span>
                        ) : price ? (
                          <span className="text-emerald-200">
                            {formatFaNumber(price)} تومان
                          </span>
                        ) : (
                          <span className="text-amber-200/85">قیمت هنوز تعیین نشده</span>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={busy || (!isOwnerVerified && Boolean(user) && !canBuyNormal)}
                        onClick={() => void handleCoinPackAction(pack.id)}
                        className={`btn-3d flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-2xl text-xs sm:text-sm font-black disabled:opacity-65 ${
                          isOwnerVerified
                            ? 'btn-3d-gold'
                            : !user
                              ? 'btn-3d-cyan'
                              : canBuyNormal
                                ? 'btn-3d-gold'
                                : 'bg-indigo-950/80 border border-white/20 text-white/60 cursor-not-allowed'
                        }`}
                      >
                        {busy ? (
                          <span>در حال ارتباط...</span>
                        ) : isOwnerVerified ? (
                          <>
                            <Crown className="h-4 w-4" />
                            <span>دریافت رایگان (مالک)</span>
                          </>
                        ) : !user ? (
                          <span>ورود برای خرید</span>
                        ) : !price ? (
                          <>
                            <Lock className="h-3.5 w-3.5" />
                            <span>در انتظار قیمت‌گذاری</span>
                          </>
                        ) : !gatewayConfigured ? (
                          <>
                            <Lock className="h-3.5 w-3.5" />
                            <span>درگاه غیرفعال</span>
                          </>
                        ) : (
                          <>
                            <ShieldCheck className="h-4 w-4" />
                            <span>خرید امن</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Purchase & Transaction History */}
          <section className="glass-stage rounded-3xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm sm:text-base font-black text-cyan-200 flex items-center gap-2">
                <History className="h-5 w-5" />
                <span>تاریخچه خریدها و تراکنش‌ها</span>
              </h3>
              {user && (
                <button
                  type="button"
                  onClick={() => void loadCoinStore()}
                  aria-label="بروزرسانی تراکنش‌ها"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/20 bg-indigo-950/80 text-cyan-200 hover:border-cyan-300"
                >
                  <RefreshCw className={`h-4 w-4 ${loadingTx ? 'animate-spin' : ''}`} />
                </button>
              )}
            </div>

            {!user ? (
              <p className="text-xs text-indigo-200/85 text-center py-4 leading-relaxed">
                برای مشاهده تاریخچه خریدها و نگهداری رسید تراکنش‌ها، ابتدا وارد حساب کاربری خود شو.
              </p>
            ) : transactions.length === 0 ? (
              <p className="text-xs text-indigo-200/85 text-center py-4">
                هنوز تراکنشی برای حساب تو ثبت نشده است.
              </p>
            ) : (
              <div className="space-y-2">
                {transactions.map((tx) => {
                  const st = TX_STATUS_BADGE[tx.status];
                  return (
                    <div
                      key={tx.id}
                      className="rounded-2xl border border-white/15 bg-indigo-950/80 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-black text-white">{tx.packTitle}</span>
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-black ${st.cls}`}
                          >
                            {st.icon === 'ok' && <Check className="h-3 w-3" />}
                            {st.icon === 'pending' && <Clock className="h-3 w-3" />}
                            {st.icon === 'fail' && <XCircle className="h-3 w-3" />}
                            {st.icon === 'owner' && <Crown className="h-3 w-3" />}
                            <span>{st.label}</span>
                          </span>
                        </div>
                        <div className="text-[11px] text-indigo-200/85 mt-1 flex items-center gap-2 flex-wrap tabular-nums">
                          <span>کد سفارش: {tx.id}</span>
                          {tx.refId && tx.refId !== tx.id && <span>· مرجع: {tx.refId}</span>}
                          <span>· {formatPersianDate(tx.createdAt)}</span>
                        </div>
                        {tx.failureReason && (
                          <div className="text-[11px] text-rose-200 mt-1">{tx.failureReason}</div>
                        )}
                      </div>

                      <div className="text-right sm:text-left shrink-0 tabular-nums">
                        <div className="text-sm font-black text-amber-300">
                          +{formatFaNumber(tx.coins)} سکه
                        </div>
                        <div className="text-[11px] font-bold text-indigo-200">
                          {tx.amountToman === 0
                            ? 'رایگان'
                            : `${formatFaNumber(tx.amountToman)} تومان`}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
