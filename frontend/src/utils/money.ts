/**
 * Pure integer / BigInt money formatting & parsing helpers.
 * Never uses floating-point arithmetic for monetary calculations.
 */

const CURRENCY_META: Record<string, { symbol: string; locale: string }> = {
  INR: { symbol: '₹', locale: 'en-IN' },
  USD: { symbol: '$', locale: 'en-US' },
};

export function formatMoney(amountMinor: number, currency: string): string {
  const code = currency.toUpperCase();
  const meta = CURRENCY_META[code] ?? { symbol: `${code} `, locale: 'en-US' };
  const val = BigInt(Math.trunc(amountMinor));
  const negative = val < 0n;
  const absVal = negative ? -val : val;
  const major = absVal / 100n;
  const minor = absVal % 100n;
  const formattedMajor = major.toLocaleString(meta.locale);
  const formattedMinor = minor.toString().padStart(2, '0');
  return `${negative ? '-' : ''}${meta.symbol}${formattedMajor}.${formattedMinor}`;
}

/**
 * Parse a decimal string like "2000", "2000.5", or "2000.50" into exact minor units.
 * Returns null if invalid or non-positive.
 */
export function parseAmountToMinor(input: string): number | null {
  const trimmed = input.trim().replace(/,/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) {
    return null;
  }
  const [majorStr, minorStr = ''] = trimmed.split('.');
  const minorPadded = minorStr.padEnd(2, '0');
  const total = BigInt(majorStr) * 100n + BigInt(minorPadded);
  if (total <= 0n || total > BigInt(Number.MAX_SAFE_INTEGER)) {
    return null;
  }
  return Number(total);
}

export function shortId(id: string | null | undefined, length = 8): string {
  if (!id) return '—';
  return id.length > length ? `${id.slice(0, length)}…` : id;
}

export function formatTimestamp(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function newIdempotencyKey(prefix = 'ui'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}
