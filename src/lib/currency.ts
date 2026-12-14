import { CURRENCY_OPTIONS, type CurrencyCode, type TimePeriod } from '../types/kagua.ts';

export function formatMoney(
  amount: number,
  currency: CurrencyCode = 'UGX',
  compact = false,
): string {
  const meta = CURRENCY_OPTIONS.find((c) => c.code === currency) ?? CURRENCY_OPTIONS[0];
  const safe = Number.isFinite(amount) ? amount : 0;

  if (compact && Math.abs(safe) >= 1_000_000) {
    const millions = safe / 1_000_000;
    return `${currency} ${millions.toFixed(millions >= 10 ? 1 : 2)}M`;
  }

  try {
    const formatted = new Intl.NumberFormat(meta.locale, {
      minimumFractionDigits: meta.decimals,
      maximumFractionDigits: meta.decimals,
    }).format(safe);
    return `${currency} ${formatted}`;
  } catch {
    return `${currency} ${Math.round(safe).toLocaleString()}`;
  }
}

export function isWithinPeriod(isoDate: string, period: TimePeriod, now = new Date()): boolean {
  const target = new Date(isoDate);
  if (Number.isNaN(target.getTime())) return false;

  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);

  if (period === 'today') {
    return target >= startOfToday;
  }
  if (period === '7d') {
    const sevenDaysAgo = new Date(startOfToday);
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
    return target >= sevenDaysAgo;
  }
  const monthAgo = new Date(startOfToday);
  monthAgo.setDate(monthAgo.getDate() - 29);
  return target >= monthAgo;
}

export function formatRelativeTime(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return 'Just now';

  const diffMs = Date.now() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString('en-UG', { month: 'short', day: 'numeric' });
}

export function makeSafeId(prefix: string): string {
  const random = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${random}`;
}

export function slugifyBusinessName(name: string, fallback = 'kagua-shop'): string {
  const slug = name
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return slug || fallback;
}

