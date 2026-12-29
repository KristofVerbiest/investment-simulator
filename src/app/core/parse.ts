/** Accepts both decimal separators: 7.5 or 7,5. */
export function parseNumber(text: string): number {
  const trimmed = text.trim();
  return trimmed === '' ? NaN : Number(trimmed.replace(',', '.'));
}

/**
 * Also accepts thousands separators: 1,500 or 1.500 or 1,250.50. A single separator that is followed
 * by three digits is read as a thousands separator, so this isn't suitable for percentages.
 */
export function parseAmount(text: string): number {
  const grouped = /^([1-9]\d{0,2}(?:([.,\s])\d{3})(?:\2\d{3})*)(?:(?!\2)[.,](\d+))?$/.exec(
    text.trim(),
  );
  if (!grouped) return parseNumber(text);
  const [, whole, , decimals = '0'] = grouped;
  return Number(`${whole.replace(/[.,\s]/g, '')}.${decimals}`);
}
