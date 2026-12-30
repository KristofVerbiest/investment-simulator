/** Accepts both decimal separators: 7.5 or 7,5. */
export function parseNumber(text: string): number {
  const trimmed = text.trim();
  return trimmed === '' ? NaN : Number(trimmed.replace(',', '.'));
}

/**
 * Also accepts thousands separators: 1,500 or 1.500 or 1,250.50. A single separator that is followed
 * by three digits is read as a thousands separator, so this isn't suitable for percentages. The
 * amount can be negative: -1,500.
 */
export function parseAmount(text: string): number {
  // Some keyboards insert a real minus sign instead of a hyphen.
  const [, sign, digits] = /^([-\u2212]?)\s*(.*)$/s.exec(text.trim())!;
  // Adding 0 turns -0 into 0.
  return (sign ? -1 : 1) * parsePositiveAmount(digits) + 0;
}

function parsePositiveAmount(text: string): number {
  // Only one sign is allowed.
  if (/^[-+]/.test(text)) return NaN;
  const grouped = /^([1-9]\d{0,2}(?:([.,\s])\d{3})(?:\2\d{3})*)(?:(?!\2)[.,](\d+))?$/.exec(text);
  if (!grouped) return parseNumber(text);
  const [, whole, , decimals = '0'] = grouped;
  return Number(`${whole.replace(/[.,\s]/g, '')}.${decimals}`);
}
