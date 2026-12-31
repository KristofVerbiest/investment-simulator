const LOCALE = 'en-US';

const money = new Intl.NumberFormat(LOCALE, {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});
const compactMoney = new Intl.NumberFormat(LOCALE, {
  style: 'currency',
  currency: 'USD',
  notation: 'compact',
  maximumFractionDigits: 1,
});
const month = new Intl.DateTimeFormat(LOCALE, { year: 'numeric', month: 'short', timeZone: 'UTC' });

/** 1234.5 → 1,235, or 1,234.5 with at most 2 decimals */
export const formatNumber = (value: number, maxDecimals = 0) =>
  value.toLocaleString(LOCALE, { maximumFractionDigits: maxDecimals });

/** 1234.5 → $1,235 */
export const formatMoney = (value: number) => money.format(value);

/** 12345 → $12.3K */
export const formatCompactMoney = (value: number) => compactMoney.format(value);

/** 0.0804 → 8.0% */
export const formatPercent = (fraction: number, decimals = 1) => {
  const text = (fraction * 100).toFixed(decimals);
  return `${Number(text) === 0 ? text.replace('-', '') : text}%`;
};

/** 0.05 → 5%, 0.0525 → 5.25% */
export const formatShortPercent = (fraction: number) => {
  // Adding 0 turns -0 into 0.
  return `${formatNumber(Number((fraction * 100).toFixed(2)) + 0, 2)}%`;
};

/** Jan 1950 */
export const formatMonth = (date: number) => month.format(date);

export const formatYears = (years: number) => `${years} ${years === 1 ? 'year' : 'years'}`;

export const formatMonths = (months: number) => `${months} ${months === 1 ? 'month' : 'months'}`;

/** 205 → 17 years, 5 → 5 months. Rounded down, for how long the money lasted. */
export const formatWholeYears = (months: number) =>
  months < 12 ? formatMonths(months) : formatYears(Math.floor(months / 12));
