import coinPackSmallImg from '../assets/images/coin_pack_small_1798490334132.jpg';
import coinPackMediumImg from '../assets/images/coin_pack_medium_1798490333306.jpg';
import coinPackLargeImg from '../assets/images/coin_pack_large_1798490333907.jpg';
import coinPackSpecialImg from '../assets/images/coin_pack_special_1798490334288.jpg';
import coinPackLegendaryImg from '../assets/images/coin_pack_legendary_1798490334847.jpg';
import { CoinPackDefinition, CoinPackId, CoinPackPrices } from '../types/game';

export const COIN_PACKS: CoinPackDefinition[] = [
  {
    id: 'pack_500',
    title: 'بسته کوچک',
    coins: 500,
    subtitle: 'شروع سریع برای خرید اولین آیتم‌ها',
    image: coinPackSmallImg,
    tier: 'small',
  },
  {
    id: 'pack_1200',
    title: 'بسته متوسط',
    coins: 1200,
    subtitle: 'کیسه پر از سکه برای شخصی‌سازی کوئیزی',
    image: coinPackMediumImg,
    tier: 'medium',
  },
  {
    id: 'pack_3000',
    title: 'بسته بزرگ',
    coins: 3000,
    subtitle: 'صندوق طلایی برای بازکردن لباس‌های کمیاب',
    badge: 'پرفروش',
    image: coinPackLargeImg,
    tier: 'large',
  },
  {
    id: 'pack_7000',
    title: 'بسته ویژه',
    coins: 7000,
    subtitle: 'گنجینه سلطنتی بنفش با ارزش خرید عالی',
    badge: 'محبوب',
    image: coinPackSpecialImg,
    tier: 'special',
  },
  {
    id: 'pack_15000',
    title: 'بسته افسانه‌ای',
    coins: 15000,
    subtitle: 'تاج و کوه سکه برای قهرمانان واقعی بازی',
    badge: 'بهترین ارزش',
    image: coinPackLegendaryImg,
    tier: 'legendary',
  },
];

export const COIN_PACK_MAP: Record<CoinPackId, CoinPackDefinition> = {
  pack_500: COIN_PACKS[0],
  pack_1200: COIN_PACKS[1],
  pack_3000: COIN_PACKS[2],
  pack_7000: COIN_PACKS[3],
  pack_15000: COIN_PACKS[4],
};

export function createEmptyCoinPackPrices(): CoinPackPrices {
  return {
    pack_500: null,
    pack_1200: null,
    pack_3000: null,
    pack_7000: null,
    pack_15000: null,
  };
}

export function normalizeCoinPackPrices(raw: unknown): CoinPackPrices {
  const out = createEmptyCoinPackPrices();
  if (!raw || typeof raw !== 'object') return out;
  const obj = raw as Record<string, unknown>;
  for (const pack of COIN_PACKS) {
    const val = obj[pack.id];
    if (typeof val === 'number' && Number.isFinite(val) && val > 0 && val <= 100_000_000) {
      out[pack.id] = Math.round(val);
    } else {
      out[pack.id] = null;
    }
  }
  return out;
}

export function getCoinPackPrice(
  prices: CoinPackPrices | undefined,
  packId: CoinPackId,
): number | null {
  if (!prices) return null;
  const val = prices[packId];
  if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
    return Math.round(val);
  }
  return null;
}
